// packages/core: framework-free. Nothing from Next, React, Vercel or the apps.
import base from './base.mjs';

const forbidden = [
  'next',
  'next/*',
  'react',
  'react/*',
  'react-dom',
  'react-dom/*',
  '@vercel/*',
  '@suitup/web',
  '@suitup/web/*',
  '@suitup/admin',
  '@suitup/admin/*',
  '**/apps/**',
];

/** @param {string} tsconfigRootDir */
export default function core(tsconfigRootDir) {
  return [
    ...base(tsconfigRootDir),
    {
      rules: {
        'no-restricted-imports': [
          'error',
          {
            patterns: [
              {
                group: forbidden,
                message: 'packages/core must stay framework-free (CLAUDE.md).',
              },
            ],
          },
        ],
      },
    },
  ];
}
