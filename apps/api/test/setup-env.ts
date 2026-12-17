// Runs before every test file (Jest `setupFiles`). Provides a complete, deterministic
// environment so tests never depend on a developer's `.env` values or a running database.
process.env.NODE_ENV = 'test';
process.env.PORT = '3000';
process.env.LOG_LEVEL = 'silent';
process.env.DATABASE_URL = 'postgresql://moneyhubx:moneyhubx@127.0.0.1:5432/moneyhubx_test';
process.env.DATABASE_SSL = 'disable';
process.env.DB_POOL_MAX = '5';
process.env.DB_CONNECTION_TIMEOUT_MS = '500';
process.env.DB_IDLE_TIMEOUT_MS = '5000';
process.env.DB_HEALTH_TIMEOUT_MS = '300';
process.env.CORS_ORIGINS = 'https://admin.moneyhubx.test';
