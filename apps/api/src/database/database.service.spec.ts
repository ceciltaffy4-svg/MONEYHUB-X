import { describe, expect, it, jest } from '@jest/globals';
import type { ConfigService } from '@nestjs/config';
import type { PinoLogger } from 'nestjs-pino';
import type { Pool } from 'pg';
import type { Env } from '../config/env.js';
import { DatabaseService, buildPoolConfig } from './database.service.js';

interface TestLogger {
  setContext: jest.Mock;
  warn: jest.Mock;
  error: jest.Mock;
}

interface FakePool {
  query: jest.Mock<(sql: string) => Promise<unknown>>;
  end: jest.Mock<() => Promise<void>>;
}

function createTestLogger(): TestLogger {
  return { setContext: jest.fn(), warn: jest.fn(), error: jest.fn() };
}

function createTestConfig(overrides: Partial<Env> = {}): ConfigService<Env, true> {
  const values: Env = {
    NODE_ENV: 'test',
    PORT: 3000,
    LOG_LEVEL: 'silent',
    DATABASE_URL: 'postgresql://moneyhubx:moneyhubx@localhost:5432/moneyhubx_test',
    DATABASE_SSL: 'disable',
    DB_POOL_MAX: 5,
    DB_CONNECTION_TIMEOUT_MS: 500,
    DB_IDLE_TIMEOUT_MS: 5000,
    DB_HEALTH_TIMEOUT_MS: 50,
    CORS_ORIGINS: [],
    ...overrides,
  };
  return {
    get: (key: keyof Env) => values[key],
  } as unknown as ConfigService<Env, true>;
}

function createService(overrides: Partial<Env> = {}, logger = createTestLogger()) {
  const service = new DatabaseService(createTestConfig(overrides), logger as unknown as PinoLogger);
  return { service, logger };
}

function installFakePool(service: DatabaseService, pool: FakePool): void {
  (service as unknown as { pool: Pool }).pool = pool as unknown as Pool;
}

describe('buildPoolConfig', () => {
  const base = {
    DATABASE_URL: 'postgresql://moneyhubx:secret@db.internal:5432/moneyhubx',
    DB_POOL_MAX: 12,
    DB_CONNECTION_TIMEOUT_MS: 2500,
    DB_IDLE_TIMEOUT_MS: 15000,
  };

  it('maps the connection settings and disables TLS when requested', () => {
    expect(buildPoolConfig({ ...base, DATABASE_SSL: 'disable' })).toEqual({
      connectionString: base.DATABASE_URL,
      max: 12,
      connectionTimeoutMillis: 2500,
      idleTimeoutMillis: 15000,
      application_name: 'moneyhubx-api',
      ssl: false,
    });
  });

  it('encrypts without certificate verification in require mode', () => {
    expect(buildPoolConfig({ ...base, DATABASE_SSL: 'require' }).ssl).toEqual({
      rejectUnauthorized: false,
    });
  });

  it('verifies the certificate chain and hostname in verify-full mode', () => {
    expect(buildPoolConfig({ ...base, DATABASE_SSL: 'verify-full' }).ssl).toEqual({
      rejectUnauthorized: true,
    });
  });
});

describe('DatabaseService', () => {
  it('logs idle client errors emitted by the pool instead of crashing', () => {
    const { service, logger } = createService();
    const realPool = (service as unknown as { pool: Pool }).pool;
    const error = new Error('terminating connection due to administrator command');

    realPool.emit('error', error);

    expect(logger.setContext).toHaveBeenCalledWith('DatabaseService');
    expect(logger.error).toHaveBeenCalledWith({ err: error }, 'PostgreSQL idle client error');
    // No connection was opened by constructing or listening to the pool.
    void realPool.end();
  });

  it('returns true when the readiness query succeeds', async () => {
    const { service, logger } = createService();
    const fakePool: FakePool = {
      query: jest
        .fn<(sql: string) => Promise<unknown>>()
        .mockResolvedValue({ rows: [{ '?column?': 1 }] }),
      end: jest.fn<() => Promise<void>>().mockResolvedValue(undefined),
    };
    installFakePool(service, fakePool);

    await expect(service.ping()).resolves.toBe(true);
    expect(fakePool.query).toHaveBeenCalledWith('SELECT 1');
    expect(logger.warn).not.toHaveBeenCalled();
  });

  it('returns false and logs a warning when the readiness query fails', async () => {
    const { service, logger } = createService();
    const failure = new Error('connect ECONNREFUSED 127.0.0.1:5432');
    const fakePool: FakePool = {
      query: jest.fn<(sql: string) => Promise<unknown>>().mockRejectedValue(failure),
      end: jest.fn<() => Promise<void>>().mockResolvedValue(undefined),
    };
    installFakePool(service, fakePool);

    await expect(service.ping()).resolves.toBe(false);
    expect(logger.warn).toHaveBeenCalledWith({ err: failure }, 'PostgreSQL health check failed');
  });

  it('returns false when the database does not answer within the health timeout', async () => {
    const { service, logger } = createService({ DB_HEALTH_TIMEOUT_MS: 25 });
    const fakePool: FakePool = {
      query: jest
        .fn<(sql: string) => Promise<unknown>>()
        .mockReturnValue(new Promise(() => undefined)),
      end: jest.fn<() => Promise<void>>().mockResolvedValue(undefined),
    };
    installFakePool(service, fakePool);

    await expect(service.ping()).resolves.toBe(false);
    expect(logger.warn).toHaveBeenCalledTimes(1);
    const logged = logger.warn.mock.calls[0]?.[0] as { err: Error };
    expect(logged.err.message).toMatch(/timed out/);
  });

  it('closes the pool once during shutdown and refuses further health checks', async () => {
    const { service } = createService();
    const fakePool: FakePool = {
      query: jest.fn<(sql: string) => Promise<unknown>>().mockResolvedValue({ rows: [] }),
      end: jest.fn<() => Promise<void>>().mockResolvedValue(undefined),
    };
    installFakePool(service, fakePool);

    await service.onModuleDestroy();
    await service.onModuleDestroy();

    expect(fakePool.end).toHaveBeenCalledTimes(1);
    await expect(service.ping()).resolves.toBe(false);
    expect(fakePool.query).not.toHaveBeenCalled();
  });

  it('logs and swallows errors while closing the pool', async () => {
    const { service, logger } = createService();
    const failure = new Error('pool already ended');
    const fakePool: FakePool = {
      query: jest.fn<(sql: string) => Promise<unknown>>(),
      end: jest.fn<() => Promise<void>>().mockRejectedValue(failure),
    };
    installFakePool(service, fakePool);

    await expect(service.onModuleDestroy()).resolves.toBeUndefined();
    expect(logger.error).toHaveBeenCalledWith(
      { err: failure },
      'Error while closing the PostgreSQL pool',
    );
  });
});
