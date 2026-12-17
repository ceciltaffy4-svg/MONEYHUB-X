import { describe, expect, it } from '@jest/globals';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { createTestApp, type TestAppOptions } from './test-app.js';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface ErrorEnvelope {
  error: {
    code: string;
    message: string;
    details?: unknown;
    requestId: string | null;
  };
}

async function withApp<T>(
  options: TestAppOptions,
  run: (app: NestExpressApplication) => Promise<T>,
): Promise<T> {
  const app = await createTestApp(options);
  try {
    return await run(app);
  } finally {
    await app.close();
  }
}

describe('Health endpoints (e2e)', () => {
  it('GET /v1/health/live reports the process as alive', () =>
    withApp({}, async (app) => {
      const res = await request(app.getHttpServer()).get('/v1/health/live').expect(200);

      expect(res.body).toMatchObject({ status: 'ok', service: 'moneyhubx-api' });
      expect(typeof res.body.timestamp).toBe('string');
      expect(Number.isNaN(Date.parse(res.body.timestamp))).toBe(false);
      expect(res.headers['x-request-id']).toMatch(UUID_PATTERN);
      expect(res.headers['x-powered-by']).toBeUndefined();
    }));

  it('GET /v1/health/ready is 200 when PostgreSQL answers', () =>
    withApp({ databaseUp: true }, async (app) => {
      const res = await request(app.getHttpServer()).get('/v1/health/ready').expect(200);

      expect(res.body).toMatchObject({ status: 'ok', checks: { database: 'up' } });
      expect(res.headers['x-request-id']).toMatch(UUID_PATTERN);
    }));

  it('GET /v1/health/ready is 503 when PostgreSQL is unavailable', () =>
    withApp({ databaseUp: false }, async (app) => {
      const res = await request(app.getHttpServer()).get('/v1/health/ready').expect(503);

      expect(res.body).toMatchObject({ status: 'unavailable', checks: { database: 'down' } });
      expect(typeof res.body.timestamp).toBe('string');
    }));
});

describe('Request validation and error handling (e2e)', () => {
  it('validates, transforms and returns a valid request body and query', () =>
    withApp({ withProbeController: true }, async (app) => {
      const res = await request(app.getHttpServer())
        .post('/v1/__test__/echo?includeDetails=true')
        .set('x-request-id', 'client-trace-0001')
        .send({ name: '  Ada  ', count: '2', unexpected: 'stripped' })
        .expect(201);

      expect(res.body).toEqual({ name: 'Ada', count: 2, includeDetails: true });
      expect(res.headers['x-request-id']).toBe('client-trace-0001');
    }));

  it('applies schema defaults when the query is omitted', () =>
    withApp({ withProbeController: true }, async (app) => {
      const res = await request(app.getHttpServer())
        .post('/v1/__test__/echo')
        .send({ name: 'Bob', count: 1 })
        .expect(201);

      expect(res.body).toEqual({ name: 'Bob', count: 1, includeDetails: false });
    }));

  it('rejects an invalid body with a consistent VALIDATION_ERROR envelope', () =>
    withApp({ withProbeController: true }, async (app) => {
      const res = await request(app.getHttpServer())
        .post('/v1/__test__/echo')
        .send({ name: '   ', count: 0 })
        .expect(400);

      const body = res.body as ErrorEnvelope;
      expect(body.error.code).toBe('VALIDATION_ERROR');
      expect(body.error.message).toBe('Request validation failed');
      const details = body.error.details as Array<{ path: string; message: string }>;
      expect(details).toHaveLength(2);
      expect(details.map((detail) => detail.path)).toEqual(
        expect.arrayContaining(['name', 'count']),
      );
      for (const detail of details) {
        expect(typeof detail.message).toBe('string');
        expect(detail.message.length).toBeGreaterThan(0);
      }
      expect(res.headers['x-request-id']).toMatch(UUID_PATTERN);
      expect(body.error.requestId).toBe(res.headers['x-request-id']);
    }));

  it('rejects an invalid query parameter with a consistent VALIDATION_ERROR envelope', () =>
    withApp({ withProbeController: true }, async (app) => {
      const res = await request(app.getHttpServer())
        .post('/v1/__test__/echo?includeDetails=maybe')
        .send({ name: 'Bob', count: 1 })
        .expect(400);

      const body = res.body as ErrorEnvelope;
      expect(body.error.code).toBe('VALIDATION_ERROR');
      expect(body.error.message).toBe('Request validation failed');
      const details = body.error.details as Array<{ path: string; message: string }>;
      expect(details).toHaveLength(1);
      expect(details[0]?.path).toBe('includeDetails');
      expect(typeof details[0]?.message).toBe('string');
      expect(details[0]?.message.length ?? 0).toBeGreaterThan(0);
      expect(body.error.requestId).toBe(res.headers['x-request-id']);
    }));

  it('maps an AppException to its status, code, message and details', () =>
    withApp({ withProbeController: true }, async (app) => {
      const res = await request(app.getHttpServer()).get('/v1/__test__/conflict').expect(409);

      const body = res.body as ErrorEnvelope;
      expect(body.error).toMatchObject({
        code: 'CONFLICT',
        message: 'The resource is in a conflicting state',
        details: { currentVersion: 3 },
      });
      expect(body.error.requestId).toMatch(UUID_PATTERN);
      expect(body.error.requestId).toBe(res.headers['x-request-id']);
    }));

  it('hides unexpected error details behind a generic 500 envelope', () =>
    withApp({ withProbeController: true }, async (app) => {
      const res = await request(app.getHttpServer()).get('/v1/__test__/boom').expect(500);

      const body = res.body as ErrorEnvelope;
      expect(body.error).toMatchObject({
        code: 'INTERNAL_ERROR',
        message: 'Internal server error',
      });
      const serialised = JSON.stringify(body);
      expect(serialised).not.toContain('Sensitive internal detail');
      expect(serialised).not.toContain('postgresql');
      expect(body.error.requestId).toBe(res.headers['x-request-id']);
    }));

  it('returns the error envelope for unknown routes', () =>
    withApp({}, async (app) => {
      const res = await request(app.getHttpServer()).get('/v1/does-not-exist').expect(404);

      const body = res.body as ErrorEnvelope;
      expect(body.error.code).toBe('NOT_FOUND');
      expect(typeof body.error.message).toBe('string');
      expect(body.error.requestId).toMatch(UUID_PATTERN);
      expect(body.error.requestId).toBe(res.headers['x-request-id']);
    }));

  it('returns a JSON error envelope for malformed JSON bodies', () =>
    withApp({ withProbeController: true }, async (app) => {
      const res = await request(app.getHttpServer())
        .post('/v1/__test__/echo')
        .set('Content-Type', 'application/json')
        .send('{"name": ')
        .expect(400);

      const body = res.body as ErrorEnvelope;
      expect(body.error.code).toBe('BAD_REQUEST');
      expect(typeof body.error.message).toBe('string');
      expect(body.error.message.length).toBeGreaterThan(0);
      expect(body.error.message).not.toContain('{');
      expect(body.error.requestId).toBe(res.headers['x-request-id']);
    }));
});

describe('Cross-origin policy (e2e)', () => {
  it('allows configured origins and does not echo unconfigured ones', () =>
    withApp({}, async (app) => {
      const allowed = await request(app.getHttpServer())
        .get('/v1/health/live')
        .set('Origin', 'https://admin.moneyhubx.test')
        .expect(200);
      expect(allowed.headers['access-control-allow-origin']).toBe('https://admin.moneyhubx.test');

      const denied = await request(app.getHttpServer())
        .get('/v1/health/live')
        .set('Origin', 'https://evil.example')
        .expect(200);
      expect(denied.headers['access-control-allow-origin']).toBeUndefined();
    }));
});

describe('OpenAPI documentation (e2e)', () => {
  it('serves the OpenAPI document with health and validation contracts', () =>
    withApp({ withProbeController: true }, async (app) => {
      const res = await request(app.getHttpServer()).get('/docs/openapi.json').expect(200);
      const document = res.body as {
        openapi: string;
        info: { title: string };
        paths: Record<string, Record<string, unknown>>;
      };

      expect(document.openapi).toMatch(/^3\./);
      expect(document.info.title).toBe('MoneyHub X API');
      expect(document.paths['/v1/health/live']?.get).toBeDefined();
      const ready = document.paths['/v1/health/ready']?.get as {
        responses: Record<string, unknown>;
      };
      expect(ready.responses['200']).toBeDefined();
      expect(ready.responses['503']).toBeDefined();

      const echo = document.paths['/v1/__test__/echo']?.post as {
        requestBody?: { content?: Record<string, { schema?: unknown }> };
        parameters?: Array<{ name?: string }>;
      };
      expect(echo).toBeDefined();
      expect(echo.requestBody?.content?.['application/json']?.schema).toBeDefined();
      expect(JSON.stringify(echo.requestBody)).toContain('name');
      expect(echo.parameters?.some((parameter) => parameter.name === 'includeDetails')).toBe(true);
    }));
});
