#!/usr/bin/env node
// Cross-platform Jest launcher. NestJS 12 is ESM and ts-jest runs in ESM mode, which requires
// Node's --experimental-vm-modules flag; resolving the Jest CLI through Node avoids hard-coded
// node_modules paths and shell-specific syntax in npm scripts.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const [, , configPath, ...forwardedArgs] = process.argv;

if (!configPath) {
  console.error('Usage: node scripts/run-jest.mjs <jest-config> [...args]');
  process.exit(2);
}

const jestBin = require.resolve('jest/bin/jest');
const result = spawnSync(
  process.execPath,
  ['--experimental-vm-modules', jestBin, '--config', configPath, ...forwardedArgs],
  { stdio: 'inherit' },
);

if (result.error) {
  console.error(result.error);
  process.exit(1);
}
process.exit(result.status ?? 1);
