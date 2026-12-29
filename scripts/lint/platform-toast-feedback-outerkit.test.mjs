import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../packages/platform');
const eslint = new ESLint({ cwd });
const files = [
  'src/toast-feedback-store.test.ts',
  'src/toast-feedback-store.ts',
  'src/toast-feedback.ts',
  'src/use-toast-feedback.ts',
];
const strictRule = 'outerkit/no-unnamed-effect';

void test('strict Outerkit covers the platform toast feedback files', async () => {
  const outside = await eslint.calculateConfigForFile('src/storage.ts');
  assert.equal(outside.rules[strictRule], undefined);
  assert.notEqual(outside.linterOptions.noInlineConfig, true);

  for (const file of files) {
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    for (const rule of ['boundaries/dependencies', 'no-restricted-globals']) {
      assert.equal(config.rules[rule]?.[0], 2, file);
      assert.deepEqual(config.rules[rule], outside.rules[rule], file);
    }
  }
});
