import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../packages/app');
const eslint = new ESLint({ cwd });
const strictRule = 'outerkit/no-unnamed-effect';
const boundaryRule = 'boundaries/dependencies';

void test('strict Outerkit covers the command palette folder and preserves app boundaries', async () => {
  const neighbor = await eslint.calculateConfigForFile('src/features/shell/use-answered-mutate.ts');
  assert.equal(neighbor.rules[strictRule], undefined);
  assert.equal(neighbor.rules[boundaryRule]?.[0], 2);

  for (const entry of ['palette-window.tsx', 'palette-web-css.ts', 'use-palette-lens.ts']) {
    const file = `src/features/shell/command-palette/${entry}`;
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    assert.deepEqual(config.rules[boundaryRule], neighbor.rules[boundaryRule], file);
    for (const key of ['boundaries/root-path', 'boundaries/include', 'boundaries/elements']) {
      assert.deepEqual(config.settings[key], neighbor.settings[key], `${file}: ${key}`);
    }
  }
});
