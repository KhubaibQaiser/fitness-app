import assert from 'node:assert/strict';
import { globSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const workspace = 'packages/app';
const cwd = path.resolve(import.meta.dirname, '../..', workspace);
const eslint = new ESLint({ cwd });
const folder = 'src/glass-deck/gd-icon-swap';
const expectedGlob = `${workspace}/${folder}/**`;
const strictRule = 'outerkit/no-unnamed-effect';

void test('strict Outerkit covers the co-located Icon Swap family and preserves other Glass Deck scopes', async () => {
  assert.ok(
    rootConfig.some(
      (config) => config.files?.flat().includes(expectedGlob) && config.rules?.[strictRule],
    ),
    expectedGlob,
  );

  const sibling = await eslint.calculateConfigForFile(
    'src/glass-deck/gd-screen-scroll/gd-screen-scroll.tsx',
  );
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
