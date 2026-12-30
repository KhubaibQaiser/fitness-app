import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const cwd = path.resolve(import.meta.dirname, '../../packages/ui');
const eslint = new ESLint({ cwd });
const deck = 'src/glass-deck';
const row = `${deck}/gd-list-row`;
const content = `${row}/components/gd-list-row-content`;
const tray = `${deck}/gd-list-tray.tsx`;
const files = [
  `${row}/gd-list-row.tsx`,
  `${row}/gd-list-row.native.tsx`,
  `${row}/gd-list-row-props.ts`,
  `${content}/gd-list-row-content.tsx`,
  `${content}/gd-list-row-content.native.tsx`,
  tray,
];
const neighbors = ['gd-text-props.ts', 'gd-parts-web-css.ts'].map((name) => `${deck}/${name}`);
const strictRule = '@typescript-eslint/no-unsafe-type-assertion';
const sharedRules = ['boundaries/dependencies', 'no-restricted-globals', 'no-restricted-syntax'];

void test('strict Outerkit covers the Glass Deck list row folder and tray', async () => {
  for (const pattern of [`${row}/**`, tray]) {
    const scope = `packages/ui/${pattern}`;
    assert.ok(
      rootConfig.some(
        (config) => config.files?.flat().includes(scope) && config.rules?.[strictRule],
      ),
      scope,
    );
  }

  const outside = await Promise.all(neighbors.map((file) => eslint.calculateConfigForFile(file)));
  for (const [index, config] of outside.entries()) {
    assert.equal(config.rules[strictRule], undefined, neighbors[index]);
    assert.notEqual(config.linterOptions.noInlineConfig, true, neighbors[index]);
  }

  for (const file of files) {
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
