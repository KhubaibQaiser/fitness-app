import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const cwd = path.resolve(import.meta.dirname, '../../packages/platform');
const eslint = new ESLint({ cwd });
const files = [
  'src/index.ts',
  'src/route-gate-script.test.ts',
  'src/storage-full.test.ts',
  'src/storage.native.ts',
  'src/theme-mode-brand.test.ts',
  'src/theme-mode-provider.tsx',
  'src/theme-mode.test.ts',
];
const neighbor = 'src/storage.ts';
const strictRule = '@typescript-eslint/no-unsafe-type-assertion';

void test('strict Outerkit covers platform exports, storage support, and theme support', async () => {
  const outside = await eslint.calculateConfigForFile(neighbor);
  assert.equal(outside.rules[strictRule], undefined, neighbor);
  assert.notEqual(outside.linterOptions.noInlineConfig, true, neighbor);

  for (const file of ['src/safe-area.ts', 'src/theme-mode.ts']) {
    const excluded = await eslint.calculateConfigForFile(file);
    assert.equal(excluded.rules[strictRule], undefined, file);
    assert.notEqual(excluded.linterOptions.noInlineConfig, true, file);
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
    for (const key of ['boundaries/root-path', 'boundaries/include', 'boundaries/elements']) {
      assert.deepEqual(config.settings[key], outside.settings[key], `${file} (${key})`);
    }
  }
});
