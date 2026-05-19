// Jest config — .js (not .ts) to avoid pulling in ts-node just for the
// config file. Tests themselves use ts-jest's transform.

/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testMatch: ['<rootDir>/test/**/*.test.ts'],
  collectCoverageFrom: ['src/**/*.ts', '!src/**/*.test.ts'],
  resetModules: false,
  bail: false,
  verbose: false,
}
