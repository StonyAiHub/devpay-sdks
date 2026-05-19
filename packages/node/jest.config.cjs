// Jest config — .js (not .ts) to avoid pulling in ts-node just for the
// config file. Tests themselves use ts-jest's transform.

/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testMatch: ['<rootDir>/test/**/*.test.ts'],
  // Integration tests hit the real sandbox backend and require an env-var
  // key. They're excluded from the default `npm test` run; opt in with
  // `npm run test:integration`.
  testPathIgnorePatterns: ['/node_modules/', '/test/integration/'],
  collectCoverageFrom: ['src/**/*.ts', '!src/**/*.test.ts'],
  resetModules: false,
  bail: false,
  verbose: false,
}
