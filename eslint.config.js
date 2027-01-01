import js from '@eslint/js';
import globals from 'globals';

export default [
  js.configs.recommended,
  { files: ['js/**/*.js'], languageOptions: { globals: globals.browser } },
  // The service worker is a classic script: Safari 13.1, the oldest browser the game runs on, cannot load a module as one.
  { files: ['sw.js'], languageOptions: { sourceType: 'script', globals: globals.serviceworker } },
  // The bot is injected into the page, where the game has put G on window.
  { files: ['tools/bot.js'], languageOptions: { globals: { ...globals.browser, G: 'readonly' } } },
  { files: ['tools/tests/**/*.mjs', 'eslint.config.js'], languageOptions: { globals: globals.node } },
];
