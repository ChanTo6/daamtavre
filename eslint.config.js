// @ts-check
const eslint = require('@eslint/js');
const { defineConfig } = require('eslint/config');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');

module.exports = defineConfig([
  {
    files: ['**/*.ts'],
    extends: [
      eslint.configs.recommended,
      tseslint.configs.recommended,
      tseslint.configs.stylistic,
      angular.configs.tsRecommended,
    ],
    processor: angular.processInlineTemplates,
    rules: {
      '@angular-eslint/directive-selector': [
        'error',
        {
          type: 'attribute',
          prefix: 'app',
          style: 'camelCase',
        },
      ],
      '@angular-eslint/component-selector': [
        'error',
        {
          type: 'element',
          prefix: 'app',
          style: 'kebab-case',
        },
      ],
      // This codebase deliberately uses NgModule-based feature modules with lazy
      // loadChildren rather than standalone components (angular.json's schematics
      // defaults set standalone: false) - flagging every component for it isn't a real
      // defect, just a different valid architecture.
      '@angular-eslint/prefer-standalone': 'off',
      // `subscribe({ error: () => {} })` is an idiomatic no-op error handler in tests/RxJS
      // call sites that only care about success, not a sign of an unfinished function body.
      '@typescript-eslint/no-empty-function': ['error', { allow: ['arrowFunctions'] }],
    },
  },
  {
    files: ['**/*.html'],
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
    rules: {
      // `!= null`/`== null` is the idiomatic, intentional way to check "not null and not
      // undefined" in one comparison - `!==`/`===` against just `null` wouldn't catch
      // `undefined`, so this isn't a defect to "fix" here.
      '@angular-eslint/template/eqeqeq': ['error', { allowNullOrUndefined: true }],
    },
  },
]);
