// Next.js apps: base + Next plugin + React hooks.
import nextPlugin from '@next/eslint-plugin-next';
import reactHooks from 'eslint-plugin-react-hooks';
import base from './base.mjs';

/** @param {string} tsconfigRootDir */
export default function next(tsconfigRootDir) {
  return [
    ...base(tsconfigRootDir),
    {
      plugins: { '@next/next': nextPlugin, 'react-hooks': reactHooks },
      rules: {
        ...nextPlugin.configs.recommended.rules,
        ...nextPlugin.configs['core-web-vitals'].rules,
        ...reactHooks.configs.recommended.rules,
      },
    },
  ];
}
