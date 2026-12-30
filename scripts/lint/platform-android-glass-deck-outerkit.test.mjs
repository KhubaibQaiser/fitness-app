import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const repo = path.resolve(import.meta.dirname, '../..');
const cwd = path.join(repo, 'packages/platform');
const eslint = new ESLint({ cwd });
const files = [
  'src/glass-deck-look.ts',
  'src/glass-deck-surface-types.ts',
  'src/glass-deck-surface.android.test.ts',
  'src/glass-deck-surface.android.tsx',
  'src/glass-mode.native.ts',
];
const strictRule = 'outerkit/no-unnamed-effect';

void test('strict Outerkit covers the Android Glass Deck surface and its selected helpers', async () => {
  const unscopedFiles = ['src/storage.ts', 'src/safe-area.ts'];
  const outside = await eslint.calculateConfigForFile('src/safe-area.ts');

  for (const file of unscopedFiles) {
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule], undefined, file);
    assert.notEqual(config.linterOptions.noInlineConfig, true, file);
  }

  for (const file of files) {
    const exactPath = `packages/platform/${file}`;
    assert.ok(
      rootConfig.some(
        (config) => config.files?.flat().includes(exactPath) && config.rules?.[strictRule],
      ),
      exactPath,
    );

    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    for (const rule of ['boundaries/dependencies', 'no-restricted-globals']) {
      assert.equal(config.rules[rule]?.[0], 2, file);
      assert.deepEqual(config.rules[rule], outside.rules[rule], file);
    }
    assert.equal(config.settings['boundaries/root-path'], repo, file);
    for (const key of ['boundaries/include', 'boundaries/elements']) {
      assert.deepEqual(config.settings[key], outside.settings[key], file);
    }
  }
});
