import { HttpStatus, StandardSchemaValidationPipe } from '@nestjs/common';
import type { StandardSchemaV1 } from '@standard-schema/spec';
import { AppException } from './app.exception.js';
import { ErrorCodes } from './error-codes.js';

/** Upper bound on validation issues returned to a client, keeping error bodies bounded. */
export const MAX_VALIDATION_ISSUES = 20;

export interface ValidationIssueDetail {
  path: string;
  message: string;
}

function formatIssuePath(path: StandardSchemaV1.Issue['path']): string {
  if (!path || path.length === 0) {
    return '';
  }
  return path
    .map((segment) =>
      String(typeof segment === 'object' && segment !== null ? segment.key : segment),
    )
    .join('.');
}

export function validationExceptionFactory(
  issues: readonly StandardSchemaV1.Issue[],
): AppException {
  const details: ValidationIssueDetail[] = issues.slice(0, MAX_VALIDATION_ISSUES).map((issue) => ({
    path: formatIssuePath(issue.path),
    message: issue.message,
  }));
  return new AppException(
    ErrorCodes.VALIDATION_ERROR,
    'Request validation failed',
    HttpStatus.BAD_REQUEST,
    details,
  );
}

/**
 * Global request validation pipe. Route handlers attach a Zod (Standard Schema) object through
 * `@Body({ schema })`, `@Query({ schema })`, `@Param({ schema })`, and NestJS validates and
 * transforms the value before the handler runs.
 */
export function createValidationPipe(): StandardSchemaValidationPipe {
  return new StandardSchemaValidationPipe({ exceptionFactory: validationExceptionFactory });
}
