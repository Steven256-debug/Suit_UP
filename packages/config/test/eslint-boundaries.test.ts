import { ESLint } from 'eslint';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

async function ruleIdsFor(config: 'base' | 'core', fixture: string): Promise<string[]> {
  const eslint = new ESLint({
    cwd: here('./fixtures/'),
    overrideConfigFile: here(`./fixtures/eslint.${config}.config.mjs`),
    ignore: false,
  });
  const [result] = await eslint.lintFiles([here(`./fixtures/${fixture}`)]);
  if (!result) throw new Error('no lint result');
  const fatal = result.messages.filter((m) => m.fatal);
  if (fatal.length > 0) throw new Error(fatal.map((m) => m.message).join('\n'));
  return result.messages.map((m) => m.ruleId ?? '');
}

// Cold TypeScript project service: slow on a busy Windows disk.
describe('shared eslint configs', { timeout: 120_000 }, () => {
  it('core config rejects next imports', async () => {
    expect(await ruleIdsFor('core', 'core-imports-next.ts')).toContain('no-restricted-imports');
  });

  it('base config does not apply the core import boundary', async () => {
    expect(await ruleIdsFor('base', 'core-imports-next.ts')).not.toContain('no-restricted-imports');
  });

  it('base config rejects floating promises', async () => {
    expect(await ruleIdsFor('base', 'floating-promise.ts')).toContain(
      '@typescript-eslint/no-floating-promises',
    );
  });

  it('base config rejects edge runtime', async () => {
    expect(await ruleIdsFor('base', 'edge-runtime.ts')).toContain('no-restricted-syntax');
  });
});
