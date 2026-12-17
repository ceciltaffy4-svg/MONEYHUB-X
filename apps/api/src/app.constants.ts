/** Stable service identifier used in logs, health responses and telemetry. */
export const SERVICE_NAME = 'moneyhubx-api';

/** Public API prefix. Public contracts are versioned from day one. */
export const API_PREFIX = 'v1';

/** Path (relative to the host root) where the non-production Swagger UI and OpenAPI document are served. */
export const OPENAPI_PATH = 'docs';

export const HEALTH_LIVE_PATH = `/${API_PREFIX}/health/live`;
