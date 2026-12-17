import { HttpException, HttpStatus } from '@nestjs/common';
import type { ErrorCode } from './error-codes.js';

/**
 * Application-level exception carrying a stable error code and optional safe details.
 * Feature modules should throw this (or map their domain errors to it) instead of throwing
 * raw HTTP exceptions so API error responses stay consistent.
 */
export class AppException extends HttpException {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    status: HttpStatus = HttpStatus.BAD_REQUEST,
    public readonly details?: unknown,
  ) {
    super({ code, message, ...(details === undefined ? {} : { details }) }, status);
  }
}
