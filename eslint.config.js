import js from '@eslint/js';
import astro from 'eslint-plugin-astro';
import jsxA11y from 'eslint-plugin-jsx-a11y-x';
import reactHooks from 'eslint-plugin-react-hooks';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
  globalIgnores(['dist/', '.astro/', 'playwright-report/', 'test-results/']),
  js.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.strictTypeChecked, tseslint.configs.stylisticTypeChecked],
    languageOptions: { parserOptions: { projectService: true } },
    rules: {
      '@typescript-eslint/consistent-type-definitions': ['error', 'interface'],
    },
  },
  {
    files: ['src/components/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended, jsxA11y.configs.strict],
    rules: {
      // Labels here wrap a control and one or two levels of styled text.
      'jsx-a11y-x/label-has-associated-control': ['error', { assert: 'either', depth: 4 }],
    },
  },
  ...astro.configs.recommended,
  {
    // The barcode domain must stay usable outside the browser and outside React.
    files: ['src/lib/{barcode,design}/**/*.ts'],
    ignores: ['src/lib/design/export.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        'document',
        'window',
        'navigator',
        'fetch',
        'localStorage',
      ],
      'no-restricted-imports': [
        'error',
        { patterns: ['react', 'react-dom', 'astro:*', '*/components/*'] },
      ],
    },
  },
);
