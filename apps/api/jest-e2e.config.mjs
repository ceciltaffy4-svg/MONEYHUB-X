import unitConfig from './jest.config.mjs';

/** HTTP integration tests: boot the real Nest application and call it with supertest. */
export default {
  ...unitConfig,
  roots: ['<rootDir>/test'],
  testMatch: ['**/*.e2e-spec.ts'],
  collectCoverageFrom: undefined,
};
