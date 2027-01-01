import js from '@eslint/js';
import globals from 'globals';

export default [
  // art.js is hand-written SVG tables that the painted-art change replaces; it is not worth linting until then.
  { ignores: ['js/art.js'] },
  js.configs.recommended,
  { files: ['js/**/*.js'], languageOptions: { globals: globals.browser } },
  // The bot is injected into the page, where the game has put G on window.
  { files: ['tools/bot.js'], languageOptions: { globals: { ...globals.browser, G: 'readonly' } } },
  { files: ['tools/tests/**/*.mjs', 'eslint.config.js'], languageOptions: { globals: globals.node } },
];
