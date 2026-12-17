import { Body, Controller, Get, HttpStatus, Post, Query } from '@nestjs/common';
import { ApiCreatedResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { AppException } from '../../src/common/errors/app.exception.js';
import { ErrorCodes } from '../../src/common/errors/error-codes.js';

/**
 * Test-only controller. It is registered exclusively by the e2e tests to exercise request
 * validation, error mapping and OpenAPI generation without adding fake endpoints to the app.
 */
export const EchoBodySchema = z.object({
  name: z.string().trim().min(1).max(40),
  count: z.coerce.number().int().min(1).max(10),
});
export type EchoBody = z.infer<typeof EchoBodySchema>;

export const ProbeQuerySchema = z.object({
  includeDetails: z.enum(['true', 'false']).default('false'),
});
export type ProbeQuery = z.infer<typeof ProbeQuerySchema>;

export const EchoResponseSchema = EchoBodySchema.extend({
  includeDetails: z.boolean(),
});

@ApiTags('test-probe')
@Controller('__test__')
export class ProbeController {
  @Post('echo')
  @ApiOperation({ operationId: 'probeEcho', summary: 'Test-only echo endpoint' })
  @ApiCreatedResponse({
    description: 'Validated and transformed echo.',
    standardSchema: EchoResponseSchema,
  })
  echo(
    @Body({ schema: EchoBodySchema }) body: EchoBody,
    @Query({ schema: ProbeQuerySchema }) query: ProbeQuery,
  ): EchoBody & { includeDetails: boolean } {
    return { ...body, includeDetails: query.includeDetails === 'true' };
  }

  @Get('conflict')
  @ApiOperation({ operationId: 'probeConflict', summary: 'Test-only domain error probe' })
  conflict(): never {
    throw new AppException(
      ErrorCodes.CONFLICT,
      'The resource is in a conflicting state',
      HttpStatus.CONFLICT,
      { currentVersion: 3 },
    );
  }

  @Get('boom')
  @ApiOperation({ operationId: 'probeBoom', summary: 'Test-only unexpected error probe' })
  boom(): never {
    throw new Error('Sensitive internal detail: postgresql://user:pass@db.internal/moneyhubx');
  }
}
