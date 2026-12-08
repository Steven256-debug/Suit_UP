// Shared base ESLint config. Call with the consuming package's directory.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export const ignores = [
  '**/node_modules/**',
  '**/.next/**',
  '**/.turbo/**',
  '**/coverage/**',
  '**/playwright-report/**',
  '**/test-results/**',
  '**/next-env.d.ts',
];

/** @param {string} tsconfigRootDir */
export default function base(tsconfigRootDir) {
  return tseslint.config(
    { ignores },
    js.configs.recommended,
    ...tseslint.configs.strictTypeChecked,
    {
      languageOptions: {
        parserOptions: { projectService: true, tsconfigRootDir },
      },
      rules: {
        '@typescript-eslint/no-floating-promises': 'error',
        '@typescript-eslint/no-misused-promises': 'error',
        'no-restricted-syntax': [
          'error',
          {
            selector:
              "ExportNamedDeclaration > VariableDeclaration > VariableDeclarator[id.name='runtime'][init.value='edge']",
            message: 'The Edge runtime is not allowed. Use the Node.js runtime.',
          },
        ],
      },
    },
    {
      files: ['**/*.mjs', '**/*.cjs', '**/*.js'],
      ...tseslint.configs.disableTypeChecked,
    },
  );
}
