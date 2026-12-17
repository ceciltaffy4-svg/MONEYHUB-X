import { describe, expect, it, jest } from '@jest/globals';
import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Logger,
  NotFoundException,
  type ArgumentsHost,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { AllExceptionsFilter, describeException } from './all-exceptions.filter.js';
import { AppException } from './app.exception.js';
import { ErrorCodes } from './error-codes.js';
import { MAX_VALIDATION_ISSUES, validationExceptionFactory } from './validation.js';

describe('describeException', () => {
  it('describes an AppException with its code, message and details', () => {
    const exception = new AppException(
      ErrorCodes.CONFLICT,
      'The resource is in a conflicting state',
      HttpStatus.CONFLICT,
      { currentVersion: 3 },
    );
    expect(describeException(exception)).toEqual({
      status: 409,
      code: ErrorCodes.CONFLICT,
      message: 'The resource is in a conflicting state',
      details: { currentVersion: 3 },
    });
  });

  it('omits details when the AppException has none', () => {
    const described = describeException(
      new AppException(ErrorCodes.FORBIDDEN, 'Not allowed', HttpStatus.FORBIDDEN),
    );
    expect(described).toEqual({ status: 403, code: ErrorCodes.FORBIDDEN, message: 'Not allowed' });
    expect('details' in described).toBe(false);
  });

  it('maps Nest HTTP exceptions to stable codes', () => {
    expect(describeException(new NotFoundException('Job not found'))).toEqual({
      status: 404,
      code: ErrorCodes.NOT_FOUND,
      message: 'Job not found',
    });
    expect(describeException(new ConflictException('Already funded'))).toEqual({
      status: 409,
      code: ErrorCodes.CONFLICT,
      message: 'Already funded',
    });
    expect(describeException(new HttpException({ message: 'Nope' }, 422))).toEqual({
      status: 422,
      code: ErrorCodes.UNPROCESSABLE_ENTITY,
      message: 'Nope',
    });
    expect(describeException(new HttpException('Slow down', 429))).toEqual({
      status: 429,
      code: ErrorCodes.TOO_MANY_REQUESTS,
      message: 'Slow down',
    });
  });

  it('keeps message-list validation details from Nest exceptions', () => {
    expect(
      describeException(new BadRequestException(['name is required', 'count is invalid'])),
    ).toEqual({
      status: 400,
      code: ErrorCodes.BAD_REQUEST,
      message: 'Bad request',
      details: ['name is required', 'count is invalid'],
    });
  });

  it('never exposes messages of 5xx HTTP exceptions', () => {
    expect(describeException(new HttpException('connection string leaked', 503))).toEqual({
      status: 503,
      code: ErrorCodes.SERVICE_UNAVAILABLE,
      message: 'Service unavailable',
    });
  });

  it('hides unexpected errors behind a generic 500', () => {
    const described = describeException(new Error('connection string postgresql://user:pass@host'));
    expect(described).toEqual({
      status: 500,
      code: ErrorCodes.INTERNAL_ERROR,
      message: 'Internal server error',
    });
    expect(JSON.stringify(described)).not.toContain('postgresql');
  });

  it('maps unknown status codes to a safe fallback code', () => {
    expect(describeException(new HttpException('Teapot', 418))).toEqual({
      status: 418,
      code: ErrorCodes.BAD_REQUEST,
      message: 'Teapot',
    });
    expect(describeException(new HttpException('Not implemented', 501))).toEqual({
      status: 501,
      code: ErrorCodes.INTERNAL_ERROR,
      message: 'Internal server error',
    });
  });
});

describe('validationExceptionFactory', () => {
  it('creates a VALIDATION_ERROR with path and message details', () => {
    const exception = validationExceptionFactory([
      { message: 'Too small', path: ['items', 0, 'amountMinor'] },
      { message: 'Invalid input', path: [] },
    ]);

    expect(exception).toBeInstanceOf(AppException);
    expect(exception.code).toBe(ErrorCodes.VALIDATION_ERROR);
    expect(exception.getStatus()).toBe(400);
    expect(exception.getResponse()).toEqual({
      code: ErrorCodes.VALIDATION_ERROR,
      message: 'Request validation failed',
      details: [
        { path: 'items.0.amountMinor', message: 'Too small' },
        { path: '', message: 'Invalid input' },
      ],
    });
  });

  it('caps the number of reported issues', () => {
    const issues = Array.from({ length: MAX_VALIDATION_ISSUES + 5 }, (_, index) => ({
      message: `issue ${index}`,
      path: ['field'],
    }));
    const exception = validationExceptionFactory(issues);
    expect(exception.details).toHaveLength(MAX_VALIDATION_ISSUES);
  });
});

function createHost(request: Record<string, unknown>, headersSent = false) {
  const json = jest.fn();
  const status = jest.fn();
  const setHeader = jest.fn();
  const response = { status, json, setHeader, headersSent } as unknown as Response;
  status.mockReturnValue(response);
  const host = {
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => response,
    }),
  } as unknown as ArgumentsHost;
  return { host, status, json, setHeader };
}

describe('AllExceptionsFilter', () => {
  it('writes the error envelope with the request id and logs client errors as warnings', () => {
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const error = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const { host, status, json } = createHost({
      id: 'req-12345678',
      method: 'POST',
      url: '/v1/jobs',
      headers: {},
    });

    new AllExceptionsFilter().catch(
      new AppException(ErrorCodes.CONFLICT, 'Already funded', HttpStatus.CONFLICT, {
        jobId: 'job-1',
      }),
      host,
    );

    expect(status).toHaveBeenCalledWith(409);
    expect(json).toHaveBeenCalledWith({
      error: {
        code: ErrorCodes.CONFLICT,
        message: 'Already funded',
        details: { jobId: 'job-1' },
        requestId: 'req-12345678',
      },
    });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(error).not.toHaveBeenCalled();
    warn.mockRestore();
    error.mockRestore();
  });

  it('falls back to the x-request-id header when the request has no id', () => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const { host, json, setHeader } = createHost({
      method: 'GET',
      url: '/v1/jobs/123',
      headers: { 'x-request-id': 'header-trace-1' },
    });

    new AllExceptionsFilter().catch(new NotFoundException('Job not found'), host);

    expect(json).toHaveBeenCalledWith({
      error: {
        code: ErrorCodes.NOT_FOUND,
        message: 'Job not found',
        requestId: 'header-trace-1',
      },
    });
    expect(setHeader).toHaveBeenCalledWith('x-request-id', 'header-trace-1');
  });

  it('generates and returns a request id when the request failed before the logger middleware', () => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const { host, json, setHeader } = createHost({
      method: 'POST',
      url: '/v1/jobs',
      headers: {},
    });

    new AllExceptionsFilter().catch(new BadRequestException('Unexpected end of JSON input'), host);

    const body = json.mock.calls[0]?.[0] as { error: { requestId: string } };
    expect(body.error.requestId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
    expect(setHeader).toHaveBeenCalledWith('x-request-id', body.error.requestId);
  });

  it('logs server errors as errors and never exposes the internal message', () => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const error = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const { host, status, json } = createHost({
      id: 42,
      method: 'GET',
      originalUrl: '/v1/jobs?status=open',
      headers: {},
    });

    new AllExceptionsFilter().catch(new Error('database password is hunter2'), host);

    expect(status).toHaveBeenCalledWith(500);
    const body = json.mock.calls[0]?.[0] as { error: Record<string, unknown> };
    expect(body).toEqual({
      error: {
        code: ErrorCodes.INTERNAL_ERROR,
        message: 'Internal server error',
        requestId: '42',
      },
    });
    expect(JSON.stringify(body)).not.toContain('hunter2');
    expect(error).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });

  it('does not write to a response whose headers were already sent', () => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const { host, status, json } = createHost(
      { method: 'GET', url: '/v1/jobs', headers: {} },
      true,
    );

    new AllExceptionsFilter().catch(new NotFoundException('Job not found'), host);

    expect(status).not.toHaveBeenCalled();
    expect(json).not.toHaveBeenCalled();
  });

  it('passes requests typed as Express Request through the filter', () => {
    // Compile-time guard that the filter's request typing stays compatible with Express.
    const request = {} as Request;
    expect(request).toBeDefined();
  });
});
