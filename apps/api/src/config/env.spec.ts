import { describe, expect, it } from '@jest/globals';
import { parseEnv } from './env.js';

const DATABASE_URL = 'postgresql://moneyhubx:moneyhubx@localhost:5432/moneyhubx_dev';

describe('environment configuration', () => {
  it('applies safe defaults for local development', () => {
    const env = parseEnv({ DATABASE_URL });
    expect(env).toEqual({
      NODE_ENV: 'development',
      PORT: 3000,
      LOG_LEVEL: 'info',
      DATABASE_URL,
      DATABASE_SSL: 'disable',
      DB_POOL_MAX: 10,
      DB_CONNECTION_TIMEOUT_MS: 5000,
      DB_IDLE_TIMEOUT_MS: 30000,
      DB_HEALTH_TIMEOUT_MS: 2000,
      CORS_ORIGINS: [],
    });
  });

  it('coerces numeric strings, normalises CORS origins and removes duplicates', () => {
    const env = parseEnv({
      DATABASE_URL,
      NODE_ENV: 'production',
      PORT: '8080',
      LOG_LEVEL: 'warn',
      DATABASE_SSL: 'verify-full',
      DB_POOL_MAX: '20',
      DB_CONNECTION_TIMEOUT_MS: '1500',
      DB_IDLE_TIMEOUT_MS: '60000',
      DB_HEALTH_TIMEOUT_MS: '500',
      CORS_ORIGINS:
        'https://admin.moneyhubx.example, http://localhost:5173/ , https://admin.moneyhubx.example',
    });

    expect(env.PORT).toBe(8080);
    expect(env.LOG_LEVEL).toBe('warn');
    expect(env.DATABASE_SSL).toBe('verify-full');
    expect(env.DB_POOL_MAX).toBe(20);
    expect(env.DB_CONNECTION_TIMEOUT_MS).toBe(1500);
    expect(env.DB_IDLE_TIMEOUT_MS).toBe(60000);
    expect(env.DB_HEALTH_TIMEOUT_MS).toBe(500);
    expect(env.CORS_ORIGINS).toEqual(['https://admin.moneyhubx.example', 'http://localhost:5173']);
  });

  it('treats an empty CORS_ORIGINS value as no browser origins allowed', () => {
    expect(parseEnv({ DATABASE_URL, CORS_ORIGINS: '' }).CORS_ORIGINS).toEqual([]);
  });

  it('reports DATABASE_URL when it is missing', () => {
    expect(() => parseEnv({})).toThrow(/DATABASE_URL/);
  });

  it.each([
    'not-a-url',
    'mysql://user:pass@localhost:3306/moneyhubx',
    'postgresql:///moneyhubx',
    'http://localhost:5432/moneyhubx',
  ])('rejects an invalid DATABASE_URL (%s)', (value) => {
    expect(() => parseEnv({ DATABASE_URL: value })).toThrow(/DATABASE_URL/);
  });

  it.each(['0', '65536', '-1', 'abc', ''])('rejects an invalid PORT (%s)', (value) => {
    expect(() => parseEnv({ DATABASE_URL, PORT: value })).toThrow(/PORT/);
  });

  it('rejects an unknown LOG_LEVEL', () => {
    expect(() => parseEnv({ DATABASE_URL, LOG_LEVEL: 'verbose' })).toThrow(/LOG_LEVEL/);
  });

  it('rejects out-of-range pool settings', () => {
    expect(() => parseEnv({ DATABASE_URL, DB_POOL_MAX: '0' })).toThrow(/DB_POOL_MAX/);
    expect(() => parseEnv({ DATABASE_URL, DB_POOL_MAX: '51' })).toThrow(/DB_POOL_MAX/);
    expect(() => parseEnv({ DATABASE_URL, DB_HEALTH_TIMEOUT_MS: '50' })).toThrow(
      /DB_HEALTH_TIMEOUT_MS/,
    );
  });

  it.each([
    'https://admin.moneyhubx.example/path',
    'ftp://admin.moneyhubx.example',
    'javascript:alert(1)',
    'admin.moneyhubx.example',
    'https://user:pass@admin.moneyhubx.example',
  ])('rejects an invalid CORS origin (%s)', (value) => {
    expect(() => parseEnv({ DATABASE_URL, CORS_ORIGINS: value })).toThrow(/CORS_ORIGINS/);
  });

  it('requires TLS in production', () => {
    expect(() => parseEnv({ DATABASE_URL, NODE_ENV: 'production' })).toThrow(/DATABASE_SSL/);
    expect(() =>
      parseEnv({ DATABASE_URL, NODE_ENV: 'production', DATABASE_SSL: 'disable' }),
    ).toThrow(/DATABASE_SSL/);
    expect(
      parseEnv({ DATABASE_URL, NODE_ENV: 'production', DATABASE_SSL: 'require' }).DATABASE_SSL,
    ).toBe('require');
  });
});
