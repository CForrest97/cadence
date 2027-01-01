import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['.astro/', '.wrangler/', 'dist/'] },
  js.configs.recommended,
  {
    files: ['src/client/**/*.js'],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['src/worker.js', 'src/server/**/*.js'],
    languageOptions: { globals: globals.worker },
  },
  {
    files: ['astro.config.mjs', '.github/scripts/**/*.mjs'],
    languageOptions: { globals: globals.nodeBuiltin },
  },
];
