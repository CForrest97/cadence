import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default [
  { ignores: ['.astro/', 'worker-configuration.d.ts', '.wrangler/', 'dist/'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['astro.config.mjs', '.github/scripts/**/*.mjs'],
    languageOptions: { globals: globals.nodeBuiltin },
  },
];
