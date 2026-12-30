import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const cwd = path.resolve(import.meta.dirname, '../../packages/ui');
const eslint = new ESLint({ cwd });
const folder = 'src/glass-deck';
const files = [
  'sky/sky.native.tsx',
  'sky/components/sky-pool.native.tsx',
  'sky/components/sky-vignette.native.tsx',
  'sky/use-sky-hour.native.ts',
  'sky/use-sky-scene.native.ts',
].map((name) => `${folder}/${name}`);
const neighbors = [
  'gd-far-plate/gd-far-plate.native.tsx',
  'gd-week-ring/gd-week-ring.native.tsx',
  'sky/sky.native.test.ts',
].map((name) => `${folder}/${name}`);
const strictRules = ['@typescript-eslint/no-unsafe-type-assertion', 'outerkit/no-unnamed-effect'];
const sharedRules = ['boundaries/dependencies', 'no-restricted-globals', 'no-restricted-syntax'];

void test('strict Outerkit covers the five native Sky files by exact path', async () => {
  const outside = await Promise.all(neighbors.map((file) => eslint.calculateConfigForFile(file)));
  for (const [index, config] of outside.entries()) {
    for (const rule of strictRules) {
      assert.equal(config.rules[rule], undefined, `${neighbors[index]}: ${rule}`);
    }
    assert.notEqual(config.linterOptions.noInlineConfig, true, neighbors[index]);
  }

  for (const file of files) {
    const exactPath = `packages/ui/${file}`;
    const config = await eslint.calculateConfigForFile(file);
    for (const rule of strictRules) {
      assert.ok(
        rootConfig.some(
          (config) => config.files?.flat().includes(exactPath) && config.rules?.[rule],
        ),
        `${exactPath}: ${rule}`,
      );
      assert.equal(config.rules[rule]?.[0], 2, `${file}: ${rule}`);
    }
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    for (const rule of sharedRules) {
      assert.equal(config.rules[rule]?.[0], 2, `${file}: ${rule}`);
      assert.deepEqual(config.rules[rule], outside[0].rules[rule], `${file}: ${rule}`);
    }
    for (const key of ['boundaries/root-path', 'boundaries/include', 'boundaries/elements']) {
      assert.deepEqual(config.settings[key], outside[0].settings[key], `${file}: ${key}`);
    }
  }
});
