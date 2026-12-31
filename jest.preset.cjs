/** Shared Jest settings; the coverage target covers domain and application code. */
module.exports = {
  testEnvironment: 'node',
  transform: { '^.+\\.ts$': 'ts-jest' },
  testMatch: ['<rootDir>/test/**/*.test.ts'],
  collectCoverageFrom: ['src/{domain,application}/**/*.ts'],
  coverageThreshold: { global: { lines: 80 } },
};
