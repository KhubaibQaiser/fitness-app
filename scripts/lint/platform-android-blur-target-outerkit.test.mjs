import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const repo = path.resolve(import.meta.dirname, '../..');
const eslint = new ESLint({ cwd: path.join(repo, 'packages/platform') });
const files = [
  'src/blur-android-state.android.ts',
  'src/blur-provider.tsx',
  'src/blur-surface.android.test.ts',
  'src/blur-surface.android.tsx',
  'src/blur-target-context.ts',
  'src/blur-target.android.tsx',
  'src/blur-test-mocks.ts',
];
const strictRule = 'outerkit/no-unnamed-effect';

void test('strict Outerkit covers the seven Android blur target files', async () => {
  const neighbor = await eslint.calculateConfigForFile('src/storage.ts');
  for (const file of ['src/storage.ts', 'src/blur-surface-extra.android.tsx']) {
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
      assert.deepEqual(config.rules[rule], neighbor.rules[rule], file);
    }
    assert.equal(config.settings['boundaries/root-path'], repo, file);
    for (const key of ['boundaries/include', 'boundaries/elements']) {
      assert.deepEqual(config.settings[key], neighbor.settings[key], file);
    }
  }
});
