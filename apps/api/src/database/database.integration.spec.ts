import { describe, expect, it } from '@jest/globals';
import type { ConfigService } from '@nestjs/config';
import type { PinoLogger } from 'nestjs-pino';
import type { Env } from '../config/env.js';
import { DatabaseService } from './database.service.js';

/**
 * Real PostgreSQL integration test. It is skipped unless TEST_DATABASE_URL is provided,
 * which keeps local unit runs free of Docker while CI (with a PostgreSQL service container)
 * exercises the actual driver, pool lifecycle and readiness query.
 */
const testDatabaseUrl = process.env.TEST_DATABASE_URL;

const describeWithDatabase = testDatabaseUrl ? describe : describe.skip;

describeWithDatabase('DatabaseService (real PostgreSQL)', () => {
  it('connects lazily, answers the readiness probe and closes cleanly', async () => {
    const values: Partial<Env> = {
      DATABASE_URL: testDatabaseUrl,
      DATABASE_SSL: 'disable',
      DB_POOL_MAX: 2,
      DB_CONNECTION_TIMEOUT_MS: 5000,
      DB_IDLE_TIMEOUT_MS: 5000,
      DB_HEALTH_TIMEOUT_MS: 5000,
    };
    const config = {
      get: (key: keyof Env) => values[key],
    } as unknown as ConfigService<Env, true>;
    const logger = {
      setContext: () => undefined,
      warn: () => undefined,
      error: () => undefined,
    } as unknown as PinoLogger;

    const service = new DatabaseService(config, logger);

    try {
      await expect(service.ping()).resolves.toBe(true);
      const result = await service.getPool().query<{ value: number }>('SELECT 1 AS value');
      expect(result.rows[0]?.value).toBe(1);
    } finally {
      await service.onModuleDestroy();
    }

    await expect(service.ping()).resolves.toBe(false);
  });
});
