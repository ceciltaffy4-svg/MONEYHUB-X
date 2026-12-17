import { describe, expect, it } from '@jest/globals';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { Writable } from 'node:stream';
import pino from 'pino';
import {
  LOG_REDACTION_CENSOR,
  LOG_REDACTION_PATHS,
  SENSITIVE_FIELDS,
  SENSITIVE_HEADERS,
  buildPinoHttpOptions,
  resolveRequestId,
} from './logger.config.js';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function fakeExchange(incoming?: string | string[]) {
  const requestHeaders: Record<string, string | string[] | undefined> = {};
  if (incoming !== undefined) {
    requestHeaders['x-request-id'] = incoming;
  }
  const responseHeaders: Record<string, string> = {};
  const req = { headers: requestHeaders } as unknown as IncomingMessage;
  const res = {
    setHeader(name: string, value: string) {
      responseHeaders[name] = value;
      return res;
    },
  } as unknown as ServerResponse;
  return { req, res, responseHeaders };
}

const asRequest = (url: string): IncomingMessage => ({ url }) as IncomingMessage;
const responseWithStatus = (statusCode: number): ServerResponse =>
  ({ statusCode }) as ServerResponse;

describe('logger configuration', () => {
  it('redacts sensitive headers and nested fields while keeping safe fields', () => {
    const lines: string[] = [];
    const stream = new Writable({
      write(chunk: Buffer | string, _encoding, callback) {
        lines.push(String(chunk));
        callback();
      },
    });
    const logger = pino(
      {
        level: 'info',
        redact: { paths: [...LOG_REDACTION_PATHS], censor: LOG_REDACTION_CENSOR },
      },
      stream,
    );

    logger.info(
      {
        password: 'top-secret-password',
        user: { pin: '4321', phone: '+254700000001', idNumber: 'ID-99887766' },
        headers: { authorization: 'Bearer secret-access-token' },
        req: {
          headers: {
            authorization: 'Bearer header-token',
            cookie: 'session=raw-cookie',
            'x-request-id': 'req-12345678',
          },
          body: {
            otp: '654321',
            amountMinor: 150000,
            deeper: { refreshToken: 'refresh-secret', nested: { safe: true } },
          },
        },
        res: { headers: { 'set-cookie': 'session=response-cookie' } },
        requestId: 'req-12345678',
      },
      'request handled',
    );

    const output = lines.join('');
    for (const secret of [
      'top-secret-password',
      '4321',
      '+254700000001',
      'ID-99887766',
      'Bearer secret-access-token',
      'Bearer header-token',
      'session=raw-cookie',
      '654321',
      'refresh-secret',
      'session=response-cookie',
    ]) {
      expect(output).not.toContain(secret);
    }
    expect(output).toContain(LOG_REDACTION_CENSOR);
    expect(output).toContain('req-12345678');
    expect(output).toContain('150000');

    const parsed = JSON.parse(lines.at(-1) ?? '{}') as Record<string, unknown>;
    expect(parsed.password).toBe(LOG_REDACTION_CENSOR);
    expect(parsed.user).toMatchObject({
      pin: LOG_REDACTION_CENSOR,
      phone: LOG_REDACTION_CENSOR,
      idNumber: LOG_REDACTION_CENSOR,
    });
    expect(parsed.headers).toMatchObject({ authorization: LOG_REDACTION_CENSOR });
    expect(parsed.req).toMatchObject({
      headers: {
        authorization: LOG_REDACTION_CENSOR,
        cookie: LOG_REDACTION_CENSOR,
        'x-request-id': 'req-12345678',
      },
      body: { otp: LOG_REDACTION_CENSOR, amountMinor: 150000 },
    });
    expect(parsed.res).toMatchObject({
      headers: { 'set-cookie': LOG_REDACTION_CENSOR },
    });
  });

  it('has redaction paths for every configured header and field', () => {
    for (const field of SENSITIVE_FIELDS) {
      expect(LOG_REDACTION_PATHS).toContain(field);
      expect(LOG_REDACTION_PATHS).toContain(`*.${field}`);
      expect(LOG_REDACTION_PATHS).toContain(`*.*.${field}`);
      expect(LOG_REDACTION_PATHS).toContain(`*.*.*.${field}`);
    }
    for (const header of SENSITIVE_HEADERS) {
      expect(LOG_REDACTION_PATHS).toContain(`headers["${header}"]`);
      expect(LOG_REDACTION_PATHS).toContain(`*.headers["${header}"]`);
      expect(LOG_REDACTION_PATHS).toContain(`*.*.headers["${header}"]`);
      expect(LOG_REDACTION_PATHS).toContain(`req.headers["${header}"]`);
      expect(LOG_REDACTION_PATHS).toContain(`res.headers["${header}"]`);
    }
  });

  describe('request ids', () => {
    it('generates a UUID and writes it to the response', () => {
      const { req, res, responseHeaders } = fakeExchange();
      const id = resolveRequestId(req, res);
      expect(id).toMatch(UUID_PATTERN);
      expect(responseHeaders['x-request-id']).toBe(id);
    });

    it('reuses a valid incoming x-request-id', () => {
      const { req, res, responseHeaders } = fakeExchange('mobile-trace:1234');
      expect(resolveRequestId(req, res)).toBe('mobile-trace:1234');
      expect(responseHeaders['x-request-id']).toBe('mobile-trace:1234');
    });

    it.each(['short', 'has spaces in it', 'line\nbreak', 'x'.repeat(129)])(
      'replaces an invalid incoming x-request-id (%j)',
      (incoming) => {
        const { req, res } = fakeExchange(incoming);
        const id = resolveRequestId(req, res);
        expect(id).toMatch(UUID_PATTERN);
        expect(id).not.toBe(incoming);
      },
    );
  });

  it('builds pino-http options from validated configuration', () => {
    const options = buildPinoHttpOptions({ LOG_LEVEL: 'debug' });
    expect(options.level).toBe('debug');
    expect(options.name).toBe('moneyhubx-api');
    expect(options.redact).toEqual({
      paths: [...LOG_REDACTION_PATHS],
      censor: LOG_REDACTION_CENSOR,
    });

    const autoLogging = options.autoLogging as { ignore?: (req: IncomingMessage) => boolean };
    const ignore = autoLogging.ignore;
    expect(ignore).toBeDefined();
    expect(ignore?.(asRequest('/v1/health/live'))).toBe(true);
    expect(ignore?.(asRequest('/v1/health/live?probe=1'))).toBe(true);
    expect(ignore?.(asRequest('/v1/health/ready'))).toBe(false);

    const customLogLevel = options.customLogLevel;
    expect(customLogLevel).toBeDefined();
    const req = {} as IncomingMessage;
    expect(customLogLevel?.(req, responseWithStatus(200))).toBe('info');
    expect(customLogLevel?.(req, responseWithStatus(404))).toBe('warn');
    expect(customLogLevel?.(req, responseWithStatus(503))).toBe('error');
    expect(customLogLevel?.(req, responseWithStatus(200), new Error('boom'))).toBe('error');
  });
});
