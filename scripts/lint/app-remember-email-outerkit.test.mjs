import assert from 'node:assert/strict';
import { globSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../packages/app');
const eslint = new ESLint({ cwd });
const folder = 'src/features/auth/remember-email';
const strictRule = 'outerkit/no-unnamed-effect';

void test('strict Outerkit applies only to remember email within auth', async () => {
  const sibling = await eslint.calculateConfigForFile('src/features/auth/auth-screen.tsx');
  assert.equal(sibling.rules[strictRule], undefined);
  assert.notEqual(sibling.linterOptions.noInlineConfig, true);

  const files = globSync(`${folder}/**/*.{ts,tsx}`, { cwd });
  assert.ok(files.length > 0);
  for (const file of files) {
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    for (const rule of [
      'boundaries/dependencies',
      'no-restricted-imports',
      'no-restricted-syntax',
    ]) {
      assert.equal(config.rules[rule]?.[0], 2, file);
      assert.deepEqual(config.rules[rule], sibling.rules[rule], file);
    }
  }
});
