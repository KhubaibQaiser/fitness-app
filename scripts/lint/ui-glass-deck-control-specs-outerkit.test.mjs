import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const cwd = path.resolve(import.meta.dirname, '../../packages/ui');
const eslint = new ESLint({ cwd });
const folder = 'src/glass-deck';
const files = [
  'gd-button-look.ts',
  'gd-controls-spec.ts',
  'gd-form-logic.test.ts',
  'gd-form-logic.ts',
  'gd-form-look.test.ts',
  'gd-form-look.ts',
  'gd-form-spec.test.ts',
  'gd-form-spec.ts',
  'gd-form-tokens.ts',
  'gd-press.test.ts',
  'gd-press.ts',
  'gd-scrub-maths.test.ts',
  'gd-scrub-maths.ts',
  'gd-scrub-web-css.test.ts',
  'gd-scrub-web-css.ts',
  'gd-search-spec.test.ts',
  'gd-search-spec.ts',
  'gd-sheet-spec.test.ts',
  'gd-sheet-spec.ts',
  'gd-side-css.test.ts',
  'gd-side-css.ts',
  'gd-thumb-maths.ts',
  'use-gd-press.native.test.ts',
  'use-gd-press.native.ts',
  'use-gd-press.ts',
].map((name) => `${folder}/${name}`);
const neighbors = ['gd-form-web-css.ts', 'gd-parts-web-css.ts'].map((name) => `${folder}/${name}`);
const strictRule = '@typescript-eslint/no-unsafe-type-assertion';
const sharedRules = ['boundaries/dependencies', 'no-restricted-globals', 'no-restricted-syntax'];

void test('strict Outerkit covers the Glass Deck control specifications and helpers', async () => {
  const outside = await Promise.all(neighbors.map((file) => eslint.calculateConfigForFile(file)));
  for (const [index, config] of outside.entries()) {
    assert.equal(config.rules[strictRule], undefined, neighbors[index]);
    assert.notEqual(config.linterOptions.noInlineConfig, true, neighbors[index]);
  }

  for (const file of files) {
    const exactPath = `packages/ui/${file}`;
    assert.ok(
      rootConfig.some(
        (config) => config.files?.flat().includes(exactPath) && config.rules?.[strictRule],
      ),
      exactPath,
    );
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    for (const rule of sharedRules) {
      assert.equal(config.rules[rule]?.[0], 2, file);
      assert.deepEqual(config.rules[rule], outside[0].rules[rule], file);
    }
    for (const key of ['boundaries/root-path', 'boundaries/include', 'boundaries/elements']) {
      assert.deepEqual(config.settings[key], outside[0].settings[key], `${file} (${key})`);
    }
  }
});
