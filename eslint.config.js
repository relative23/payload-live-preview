import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';

export default tseslint.config(
  {
    ignores: [
      '.stryker-tmp/**',
      'dist/**',
      'node_modules/**',
      '.archive/**',
      'coverage/**',
      'examples/**',
      // A 1.x consumer's files, kept byte for byte for the migration tests.
      'tests/migration/**',
      'playwright-report/**',
      'test-results/**',
      '*.config.js',
      'src/inline/runtime.generated.ts',
      'src/inline/runtime-lean.generated.ts',
      'src/inline/loader.generated.ts',
      'src/inline/fragment.generated.ts',
      // Local-only working files (`.git/info/exclude`): they are not part of
      // the project's tsconfig, so the type-aware rules cannot see them and
      // would fail the whole run on a file that never ships.
      'docs/PRIVATE-*',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        // Plain-JS runners belong to scripts/tsconfig.json so typed linting
        // shares a configured project instead of one fallback per file.
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
      ],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/explicit-function-return-type': [
        'error',
        { allowExpressions: true, allowTypedFunctionExpressions: true },
      ],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      '@typescript-eslint/restrict-template-expressions': [
        'error',
        { allowNumber: true, allowBoolean: true },
      ],
      '@typescript-eslint/prefer-readonly': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      // 600, raised from 500 on 2026-09-13. The two files sitting on the old
      // cap hold one responsibility each -- a single class, and a budget table --
      // so a split there would have moved lines without separating a second job.
      // Length still asks the question; it just no longer answers it. Past 600,
      // ask again whether the file has grown one. Generated bundles are ignored
      // above.
      'max-lines': ['error', { max: 600, skipBlankLines: false, skipComments: false }],
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      'no-debugger': 'error',
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      curly: ['error', 'multi-line'],
    },
  },
  {
    files: ['scripts/audit-graph.mjs', 'scripts/audit-registry.mjs', 'scripts/github-issue.mjs'],
    // 2026-10-03: native Node CLI modules use checked JSDoc and declaration contracts;
    // this rule reads TypeScript return syntax and does not recognize JSDoc.
    // 2026-10-30: github-issue.mjs joins them; the latest watch's report job runs it without npm ci.
    rules: { '@typescript-eslint/explicit-function-return-type': 'off' },
  },
  {
    files: [
      'scripts/architecture-capabilities.ts',
      'scripts/architecture-graph.ts',
      'scripts/build-define-policy.ts',
      'scripts/payload-sender-model.ts',
      'scripts/runner-config-policy.ts',
      'scripts/test-policy-scanner.ts',
      'src/codegen/parser/resolve.ts',
      'src/doctor/v3-options.ts',
      'src/migrate/ast.ts',
      'src/migrate/codemods/expand-defaults-v1.ts',
      'src/migrate/codemods/move-fetch-preview-helpers.ts',
      'src/migrate/codemods/rename-admin-origins-option.ts',
      'src/migrate/codemods/rename-bindings-authorized-option.ts',
      'src/migrate/codemods/rename-is-preview-request.ts',
      'src/migrate/option-literals.ts',
      'tests/unit/migrate/app-two-nextjs-1.8.1.test.ts',
    ],
    // 2026-12-28. The strict preset added this rule in typescript-eslint 8.74.
    // It loses ts-morph's Node base through mixin constructors such as
    // IfStatementBase and reports 81 genuine node instances in these files.
    rules: { '@typescript-eslint/no-unsafe-class-instance-assignment': 'off' },
  },
  {
    files: ['tests/**/*.ts', 'scripts/**/*.ts'],
    rules: {
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/explicit-function-return-type': 'off',
      '@typescript-eslint/no-empty-function': 'off',
      '@typescript-eslint/no-unused-vars': 'off',
      '@typescript-eslint/no-confusing-void-expression': 'off',
      'no-console': 'off',
    },
  },
);
