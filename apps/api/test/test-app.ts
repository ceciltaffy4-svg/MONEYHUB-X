import 'reflect-metadata';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/bootstrap.js';
import { DatabaseService } from '../src/database/database.service.js';
import { ProbeController } from './fixtures/probe.controller.js';

export interface TestAppOptions {
  /** Simulated result of the database readiness probe. Defaults to true. */
  databaseUp?: boolean;
  /** Register the test-only probe controller (validation and error cases). */
  withProbeController?: boolean;
}

/**
 * Boots the real AppModule with the same global wiring as main.ts. The PostgreSQL service is
 * replaced by a stub so e2e tests do not need a running database; real connectivity is covered
 * by the optional database integration test when TEST_DATABASE_URL is provided.
 */
export async function createTestApp(options: TestAppOptions = {}): Promise<NestExpressApplication> {
  const databaseUp = options.databaseUp ?? true;
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
    controllers: options.withProbeController ? [ProbeController] : [],
  })
    .overrideProvider(DatabaseService)
    .useValue({
      ping: async () => databaseUp,
      getPool: () => {
        throw new Error('The database pool is not available in e2e tests.');
      },
      onModuleDestroy: async () => undefined,
    })
    .compile();

  const app = moduleRef.createNestApplication<NestExpressApplication>({ bufferLogs: true });
  configureApp(app);
  await app.init();
  return app;
}
