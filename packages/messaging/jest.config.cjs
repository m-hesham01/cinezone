// These tests need Docker: they run against real MongoDB and Kafka containers.
module.exports = {
  ...require('../../jest.preset.cjs'),
  testMatch: ['<rootDir>/test/**/*.int.test.ts'],
  collectCoverageFrom: ['src/**/*.ts'],
  testTimeout: 60_000,
};
