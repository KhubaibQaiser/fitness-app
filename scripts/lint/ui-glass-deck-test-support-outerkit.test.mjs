import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const cwd = path.resolve(import.meta.dirname, '../../packages/ui');
const eslint = new ESLint({ cwd });
const folder = 'src/glass-deck';
const files = [
  'doc-section.ts',
  'no-render-mode-read.allowlist.ts',
  'no-render-mode-read.baseline.ts',
  'no-render-mode-read.test.ts',
].map((name) => `${folder}/${name}`);
const neighbors = ['gd-text-props.ts', 'gd-week-ring/gd-week-ring.native.tsx'].map(
  (name) => `${folder}/${name}`,
);
const strictRule = '@typescript-eslint/no-unsafe-type-assertion';
const sharedRules = ['boundaries/dependencies', 'no-restricted-globals', 'no-restricted-syntax'];

void test('strict Outerkit covers the Glass Deck design test helpers and theme-mode guard', async () => {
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
