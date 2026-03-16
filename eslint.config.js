const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier');

module.exports = [
  ...expoConfig,
  prettierConfig,
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['__tests__/**/*.ts', '__tests__/**/*.tsx'],
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
      // Jest mocks often need to run before module import side effects.
      'import/first': 'off',
    },
  },
  {
    ignores: ['.expo/', 'workers/', 'supabase/', 'coverage/', 'dist/'],
  },
];
