// Plain logic only for now. Screens are covered by Playwright against the web build.
module.exports = {
  ...require('../../jest.preset.cjs'),
  transform: { '^.+\\.ts$': ['ts-jest', { tsconfig: '<rootDir>/../../tsconfig.base.json' }] },
  collectCoverageFrom: [
    'src/accounts.ts',
    'src/fetch-health.ts',
    'src/lock.ts',
    'src/password.ts',
    'src/send.ts',
    'src/sessions.ts',
  ],
};
