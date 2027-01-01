/** For tests that need Docker: they run against real MongoDB and Kafka containers. */
module.exports = {
  ...require('./jest.preset.cjs'),
  testMatch: ['<rootDir>/test/**/*.int.test.ts'],
  testPathIgnorePatterns: ['/node_modules/'],
  testTimeout: 60_000,
};
