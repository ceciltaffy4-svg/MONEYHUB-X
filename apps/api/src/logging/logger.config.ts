import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Params } from 'nestjs-pino';
import type { Options } from 'pino-http';
import { HEALTH_LIVE_PATH, SERVICE_NAME } from '../app.constants.js';
import type { Env } from '../config/env.js';

export const LOG_REDACTION_CENSOR = '[REDACTED]';

/** Header values that must never appear in logs. */
export const SENSITIVE_HEADERS = [
  'authorization',
  'proxy-authorization',
  'cookie',
  'set-cookie',
  'x-api-key',
  'x-callback-secret',
  'x-withdrawal-pin',
] as const;

/**
 * Field names redacted at the top level and up to three levels deep
 * (for example `password`, `user.pin`, `req.body.otp`, `callback.body.data.refreshToken`).
 * Matching is case-sensitive, so application code must use these exact camelCase names.
 */
export const SENSITIVE_FIELDS = [
  'password',
  'currentPassword',
  'newPassword',
  'pin',
  'withdrawalPin',
  'otp',
  'accessToken',
  'refreshToken',
  'token',
  'secret',
  'apiKey',
  'consumerSecret',
  'passkey',
  'idNumber',
  'nationalId',
  'phone',
  'msisdn',
  'cardNumber',
  'cvv',
] as const;

function buildRedactionPaths(): string[] {
  const paths = new Set<string>();
  for (const header of SENSITIVE_HEADERS) {
    paths.add(`headers["${header}"]`);
    paths.add(`*.headers["${header}"]`);
    paths.add(`*.*.headers["${header}"]`);
    paths.add(`req.headers["${header}"]`);
    paths.add(`res.headers["${header}"]`);
  }
  // Redact sensitive field names at the top level and up to three levels deep.
  for (const field of SENSITIVE_FIELDS) {
    paths.add(field);
    paths.add(`*.${field}`);
    paths.add(`*.*.${field}`);
    paths.add(`*.*.*.${field}`);
  }
  return [...paths];
}

export const LOG_REDACTION_PATHS: readonly string[] = buildRedactionPaths();

/** Client-supplied correlation ids are accepted only when short and URL-safe. */
const REQUEST_ID_PATTERN = /^[A-Za-z0-9._:-]{8,128}$/;

export function resolveRequestId(req: IncomingMessage, res: ServerResponse): string {
  const header = req.headers['x-request-id'];
  const candidate = Array.isArray(header) ? header[0] : header;
  const requestId =
    candidate !== undefined && REQUEST_ID_PATTERN.test(candidate) ? candidate : randomUUID();
  res.setHeader('x-request-id', requestId);
  return requestId;
}

export function buildPinoHttpOptions(env: Pick<Env, 'LOG_LEVEL'>): Options {
  return {
    level: env.LOG_LEVEL,
    name: SERVICE_NAME,
    genReqId: resolveRequestId,
    redact: { paths: [...LOG_REDACTION_PATHS], censor: LOG_REDACTION_CENSOR },
    autoLogging: {
      ignore: (req) => {
        const path = req.url?.split('?')[0];
        return path === HEALTH_LIVE_PATH;
      },
    },
    customLogLevel: (_req, res, error) => {
      if (error || res.statusCode >= 500) {
        return 'error';
      }
      if (res.statusCode >= 400) {
        return 'warn';
      }
      return 'info';
    },
  };
}

export function buildLoggerParams(env: Pick<Env, 'LOG_LEVEL'>): Params {
  return { pinoHttp: buildPinoHttpOptions(env) };
}
