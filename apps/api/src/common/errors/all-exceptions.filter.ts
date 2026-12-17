import { randomUUID } from 'node:crypto';
import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { AppException } from './app.exception.js';
import {
  ErrorCodes,
  type ErrorCode,
  defaultMessageForStatus,
  errorCodeForStatus,
} from './error-codes.js';
import type { ErrorResponseBody } from './error-response.js';

export interface DescribedException {
  status: number;
  code: ErrorCode;
  message: string;
  details?: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/**
 * Maps any thrown value to the public error contract. Unknown errors never expose their
 * message or stack to the client; 5xx details are always replaced with a generic message.
 */
export function describeException(exception: unknown): DescribedException {
  if (exception instanceof AppException) {
    return {
      status: exception.getStatus(),
      code: exception.code,
      message: exception.message,
      ...(exception.details !== undefined ? { details: exception.details } : {}),
    };
  }

  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    const code = errorCodeForStatus(status);
    const fallbackMessage = defaultMessageForStatus(status);
    if (status >= 500) {
      return { status, code, message: fallbackMessage };
    }
    const payload = exception.getResponse();
    if (typeof payload === 'string' && payload.length > 0) {
      return { status, code, message: payload };
    }
    if (isRecord(payload)) {
      const payloadMessage = payload.message;
      if (typeof payloadMessage === 'string' && payloadMessage.length > 0) {
        return { status, code, message: payloadMessage };
      }
      if (
        Array.isArray(payloadMessage) &&
        payloadMessage.length > 0 &&
        payloadMessage.every((item) => typeof item === 'string')
      ) {
        return { status, code, message: fallbackMessage, details: payloadMessage };
      }
    }
    return { status, code, message: fallbackMessage };
  }

  return {
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    code: ErrorCodes.INTERNAL_ERROR,
    message: defaultMessageForStatus(HttpStatus.INTERNAL_SERVER_ERROR),
  };
}

/**
 * Correlates error responses with request logs. The pino-http middleware normally assigns
 * `req.id` and the response header; if a request fails before that middleware runs (for example
 * malformed JSON rejected by the body parser), a request id is generated here so the error
 * envelope and response header are still consistent.
 */
function resolveRequestId(request: Request & { id?: unknown }, response: Response): string {
  if (typeof request.id === 'string' && request.id.length > 0) {
    return request.id;
  }
  if (typeof request.id === 'number') {
    return String(request.id);
  }
  const header = request.headers['x-request-id'];
  const incoming = Array.isArray(header) ? header[0] : header;
  const requestId = typeof incoming === 'string' && incoming.length > 0 ? incoming : randomUUID();
  if (!response.headersSent) {
    response.setHeader('x-request-id', requestId);
  }
  return requestId;
}

/**
 * Global catch-all exception filter producing the consistent error envelope:
 * `{ error: { code, message, details?, requestId } }`.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request & { id?: unknown }>();
    const response = http.getResponse<Response>();
    const requestId = resolveRequestId(request, response);
    const described = describeException(exception);
    const logContext = {
      code: described.code,
      status: described.status,
      requestId,
      method: request.method,
      path: request.originalUrl ?? request.url,
    };

    if (described.status >= 500) {
      this.logger.error({ ...logContext, err: exception }, 'Request failed with a server error');
    } else {
      this.logger.warn(logContext, 'Request rejected');
    }

    if (response.headersSent) {
      return;
    }

    const body: ErrorResponseBody = {
      error: {
        code: described.code,
        message: described.message,
        ...(described.details !== undefined ? { details: described.details } : {}),
        requestId,
      },
    };
    response.status(described.status).json(body);
  }
}
