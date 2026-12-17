import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { OPENAPI_PATH } from './app.constants.js';

/**
 * OpenAPI 3 document and Swagger UI. Mounted only outside production.
 * The document is served at `/docs/openapi.json` and the UI at `/docs`.
 */
export function setupOpenApi(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('MoneyHub X API')
    .setDescription(
      'MoneyHub X Stage 1 (HustlePay MVP) API. Money amounts are integers in minor units. ' +
        'This documentation is generated from the running application and is not served in production.',
    )
    .setVersion('1.0.0')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup(OPENAPI_PATH, app, document, {
    jsonDocumentUrl: `${OPENAPI_PATH}/openapi.json`,
    customSiteTitle: 'MoneyHub X API docs',
  });
}
