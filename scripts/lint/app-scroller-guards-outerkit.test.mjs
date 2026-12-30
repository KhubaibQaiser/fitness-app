import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../packages/app');
const eslint = new ESLint({ cwd });
const strictRule = 'outerkit/no-unnamed-effect';
const boundary = 'boundaries/dependencies';

void test('the App screen-scroller guards use strict lint', async () => {
  const siblingPath = 'src/features/shell/old-screen-main.tsx';
  assert.ok(existsSync(path.join(cwd, siblingPath)), siblingPath);
  const sibling = await eslint.calculateConfigForFile(siblingPath);
  assert.equal(sibling.rules[boundary]?.[0], 2, siblingPath);
  assert.equal(sibling.rules[strictRule], undefined, siblingPath);

  for (const file of [
    'src/features/header-clip.test.ts',
    'src/features/pinned-corners.test.ts',
    'src/glass-deck/gd-screen-scroll/gd-screen-scroll-web-css.ts',
  ]) {
    assert.ok(existsSync(path.join(cwd, file)), file);
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    assert.deepEqual(config.rules[boundary], sibling.rules[boundary], file);
    assert.deepEqual(
      config.rules['no-restricted-syntax'],
      sibling.rules['no-restricted-syntax'],
      file,
    );
  }

  const nativeTestPath = 'src/glass-deck/gd-screen-scroll/gd-screen-scroll.native-parity.test.ts';
  assert.ok(existsSync(path.join(cwd, nativeTestPath)), nativeTestPath);
  const nativeTest = await eslint.calculateConfigForFile(nativeTestPath);
  assert.equal(nativeTest.rules[strictRule], undefined, nativeTestPath);
  assert.deepEqual(nativeTest.rules[boundary], sibling.rules[boundary], nativeTestPath);
});
