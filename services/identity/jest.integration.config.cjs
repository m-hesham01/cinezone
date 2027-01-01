const preset = require('../../jest.integration.preset.cjs');

// jose is published as ES modules only, which Jest can't load before Node 24, so it is converted.
const toCommonJs = {
  tsconfig: { allowJs: true, module: 'commonjs', moduleResolution: 'bundler', target: 'es2024' },
  diagnostics: false,
};

module.exports = {
  ...preset,
  collectCoverageFrom: ['src/infrastructure/**/*.ts'],
  transform: { ...preset.transform, '[/\\\\]jose[/\\\\].+\\.js$': ['ts-jest', toCommonJs] },
  transformIgnorePatterns: ['[/\\\\]node_modules[/\\\\](?!\\.pnpm[/\\\\]jose@|jose[/\\\\])'],
};
