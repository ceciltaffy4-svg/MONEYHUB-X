import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { SERVICE_NAME } from '../app.constants.js';
import { DatabaseService } from '../database/database.service.js';
import {
  HealthLiveResponseSchema,
  HealthReadyResponseSchema,
  type HealthLiveResponse,
  type HealthReadyResponse,
} from './health.schemas.js';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly database: DatabaseService) {}

  /** Liveness: the process is running and able to answer HTTP requests. */
  @Get('live')
  @ApiOperation({ operationId: 'healthLive', summary: 'Liveness probe' })
  @ApiOkResponse({
    description: 'The API process is alive.',
    standardSchema: HealthLiveResponseSchema,
  })
  live(): HealthLiveResponse {
    return {
      status: 'ok',
      service: SERVICE_NAME,
      timestamp: new Date().toISOString(),
    };
  }

  /** Readiness: required dependencies (PostgreSQL) are reachable. */
  @Get('ready')
  @ApiOperation({ operationId: 'healthReady', summary: 'Readiness probe' })
  @ApiOkResponse({
    description: 'The API is ready to receive traffic.',
    standardSchema: HealthReadyResponseSchema,
  })
  @ApiServiceUnavailableResponse({
    description: 'A required dependency is unavailable.',
    standardSchema: HealthReadyResponseSchema,
  })
  async ready(@Res({ passthrough: true }) res: Response): Promise<HealthReadyResponse> {
    const databaseUp = await this.database.ping();
    const timestamp = new Date().toISOString();
    if (!databaseUp) {
      res.status(HttpStatus.SERVICE_UNAVAILABLE);
      return { status: 'unavailable', checks: { database: 'down' }, timestamp };
    }
    return { status: 'ok', checks: { database: 'up' }, timestamp };
  }
}
