// @ts-check
const eslint = require('@eslint/js');
const { defineConfig } = require('eslint/config');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');

module.exports = defineConfig([
  {
    // `openapi.d.ts` est généré par `npm run api:types` (voir package.json) et ne doit jamais
    // être édité à la main, y compris pour satisfaire le linteur — voir sa propre en-tête.
    ignores: ['src/app/core/api/openapi.d.ts'],
  },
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
          prefix: 'dv',
          style: 'camelCase',
        },
      ],
      '@angular-eslint/component-selector': [
        'error',
        [
          { type: 'element', prefix: 'dv', style: 'kebab-case' },
          // Quelques primitifs (ui/bouton) « augmentent » un élément natif (`button[dvBouton]`)
          // plutôt que d'en envelopper un nouveau, pour garder la sémantique/l'accessibilité
          // native du navigateur intacte — un choix délibéré, pas un oubli du préfixe `dv`.
          { type: 'attribute', prefix: 'dv', style: 'camelCase' },
        ],
      ],
    },
  },
  {
    files: ['**/*.html'],
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
    rules: {},
  },
]);
