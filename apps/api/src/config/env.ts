import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

export const NODE_ENVS = ['development', 'test', 'production'] as const;
export type NodeEnv = (typeof NODE_ENVS)[number];

export const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const;
export type LogLevel = (typeof LOG_LEVELS)[number];

export const DATABASE_SSL_MODES = ['disable', 'require', 'verify-full'] as const;
export type DatabaseSslMode = (typeof DATABASE_SSL_MODES)[number];

function isPostgresConnectionUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      (url.protocol === 'postgres:' || url.protocol === 'postgresql:') && url.hostname.length > 0
    );
  } catch {
    return false;
  }
}

const corsOriginsSchema = z
  .string()
  .default('')
  .transform((raw, ctx) => {
    const origins: string[] = [];
    for (const entry of raw
      .split(',')
      .map((part) => part.trim())
      .filter((part) => part.length > 0)) {
      let origin: string;
      try {
        const url = new URL(entry);
        const isHttp = url.protocol === 'http:' || url.protocol === 'https:';
        const withoutTrailingSlash = entry.endsWith('/') ? entry.slice(0, -1) : entry;
        if (!isHttp || url.origin !== withoutTrailingSlash) {
          throw new Error('invalid origin');
        }
        origin = url.origin;
      } catch {
        ctx.addIssue({
          code: 'custom',
          message:
            'must be a comma-separated list of http(s) origins (for example https://admin.example.com)',
        });
        return z.NEVER;
      }
      if (!origins.includes(origin)) {
        origins.push(origin);
      }
    }
    return origins;
  });

/**
 * Environment contract for the API process. It is validated by @nestjs/config before the
 * application starts serving traffic. Only variables the API actually reads belong here.
 */
export const envSchema = z
  .object({
    NODE_ENV: z.enum(NODE_ENVS).default('development'),
    PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
    LOG_LEVEL: z.enum(LOG_LEVELS).default('info'),
    DATABASE_URL: z
      .string({ error: 'DATABASE_URL is required' })
      .min(1, 'DATABASE_URL is required')
      .refine(isPostgresConnectionUrl, 'must be a postgres:// or postgresql:// connection URL'),
    DATABASE_SSL: z.enum(DATABASE_SSL_MODES).default('disable'),
    DB_POOL_MAX: z.coerce.number().int().min(1).max(50).default(10),
    DB_CONNECTION_TIMEOUT_MS: z.coerce.number().int().min(100).max(60_000).default(5_000),
    DB_IDLE_TIMEOUT_MS: z.coerce.number().int().min(1_000).max(600_000).default(30_000),
    DB_HEALTH_TIMEOUT_MS: z.coerce.number().int().min(100).max(10_000).default(2_000),
    CORS_ORIGINS: corsOriginsSchema,
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production' && env.DATABASE_SSL === 'disable') {
      ctx.addIssue({
        code: 'custom',
        path: ['DATABASE_SSL'],
        message: 'must be "require" or "verify-full" when NODE_ENV=production',
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

/** Parse and validate an environment object. Throws a ZodError when invalid. */
export function parseEnv(input: Record<string, unknown>): Env {
  return envSchema.parse(input);
}

const configDir = dirname(fileURLToPath(import.meta.url));
const apiRoot = resolve(configDir, '..', '..');
const repositoryRoot = resolve(apiRoot, '..', '..');

/**
 * Env files consulted by @nestjs/config; the first file that defines a variable wins and real
 * process environment variables always take precedence over files. The API-local files come
 * first, then the repository root so a single root `.env` works for the whole workspace.
 */
export const envFilePaths = [
  resolve(apiRoot, '.env.local'),
  resolve(apiRoot, '.env'),
  resolve(repositoryRoot, '.env.local'),
  resolve(repositoryRoot, '.env'),
];
