import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PinoLogger } from 'nestjs-pino';
import { Pool, type PoolConfig } from 'pg';
import type { DatabaseSslMode, Env } from '../config/env.js';

export interface DatabaseEnvironment {
  DATABASE_URL: string;
  DATABASE_SSL: DatabaseSslMode;
  DB_POOL_MAX: number;
  DB_CONNECTION_TIMEOUT_MS: number;
  DB_IDLE_TIMEOUT_MS: number;
}

function sslConfig(mode: DatabaseSslMode): PoolConfig['ssl'] {
  switch (mode) {
    case 'disable':
      return false;
    case 'require':
      // Encrypt the connection without verifying the server certificate (libpq "require").
      return { rejectUnauthorized: false };
    case 'verify-full':
      // Encrypt and verify the certificate chain and hostname.
      return { rejectUnauthorized: true };
  }
}

export function buildPoolConfig(env: DatabaseEnvironment): PoolConfig {
  return {
    connectionString: env.DATABASE_URL,
    max: env.DB_POOL_MAX,
    connectionTimeoutMillis: env.DB_CONNECTION_TIMEOUT_MS,
    idleTimeoutMillis: env.DB_IDLE_TIMEOUT_MS,
    application_name: 'moneyhubx-api',
    ssl: sslConfig(env.DATABASE_SSL),
  };
}

/**
 * Owns the PostgreSQL connection pool for the process.
 *
 * The pool connects lazily on first query, so the API can boot while PostgreSQL is still
 * starting; readiness (`GET /v1/health/ready`) reports the database state instead. The pool is
 * closed during graceful shutdown. Repositories obtain the pool via `getPool()` and must not
 * cache it beyond their own lifetime.
 */
@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly logger: PinoLogger;
  private readonly healthTimeoutMs: number;
  private readonly pool: Pool;
  private closed = false;

  constructor(config: ConfigService<Env, true>, logger: PinoLogger) {
    this.logger = logger;
    this.logger.setContext(DatabaseService.name);
    this.healthTimeoutMs = config.get('DB_HEALTH_TIMEOUT_MS', { infer: true });
    this.pool = new Pool(
      buildPoolConfig({
        DATABASE_URL: config.get('DATABASE_URL', { infer: true }),
        DATABASE_SSL: config.get('DATABASE_SSL', { infer: true }),
        DB_POOL_MAX: config.get('DB_POOL_MAX', { infer: true }),
        DB_CONNECTION_TIMEOUT_MS: config.get('DB_CONNECTION_TIMEOUT_MS', { infer: true }),
        DB_IDLE_TIMEOUT_MS: config.get('DB_IDLE_TIMEOUT_MS', { infer: true }),
      }),
    );
    // Idle clients can emit errors (for example when the server restarts). Log them instead
    // of letting an unhandled 'error' event crash the process.
    this.pool.on('error', (error) => {
      this.logger.error({ err: error }, 'PostgreSQL idle client error');
    });
  }

  /** The process-wide PostgreSQL pool. Intended for repositories inside feature modules. */
  getPool(): Pool {
    return this.pool;
  }

  /** Bounded readiness probe: true when a trivial query succeeds within the health timeout. */
  async ping(): Promise<boolean> {
    if (this.closed) {
      return false;
    }
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(
        () => reject(new Error('Database health check timed out')),
        this.healthTimeoutMs,
      );
      timer.unref();
    });
    try {
      await Promise.race([this.pool.query('SELECT 1'), timeout]);
      return true;
    } catch (error) {
      if (!this.closed) {
        this.logger.warn({ err: error }, 'PostgreSQL health check failed');
      }
      return false;
    } finally {
      if (timer !== undefined) {
        clearTimeout(timer);
      }
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.closed) {
      return;
    }
    this.closed = true;
    try {
      await this.pool.end();
    } catch (error) {
      this.logger.error({ err: error }, 'Error while closing the PostgreSQL pool');
    }
  }
}
