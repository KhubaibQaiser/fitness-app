import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const repo = path.resolve(import.meta.dirname, '../..');
const cwd = path.join(repo, 'packages/ui');
const eslint = new ESLint({ cwd });
const files = [
  'src/components/hit-target.tsx',
  'src/components/weight-chart/weight-chart-layout.test.ts',
  'src/components/weight-chart/weight-chart-layout.ts',
  'src/components/weight-chart/weight-chart-motion.test.ts',
  'src/components/weight-chart/weight-chart-path.test.ts',
  'src/components/weight-chart/weight-chart-path.ts',
];
const strictRules = ['@typescript-eslint/no-unsafe-type-assertion', 'outerkit/no-unnamed-effect'];
const sharedRules = ['boundaries/dependencies', 'no-restricted-globals', 'no-restricted-syntax'];

void test('strict Outerkit covers the weight chart helpers and hit target and preserves UI boundaries', async () => {
  const neighbor = await eslint.calculateConfigForFile(
    'src/components/weight-chart/weight-chart.tsx',
  );
  for (const file of [
    'src/components/weight-chart/weight-chart.tsx',
    'src/components/weight-chart-layout.native.ts',
    'src/components/weight-chart-path-extra.ts',
  ]) {
    const config = await eslint.calculateConfigForFile(file);
    for (const rule of strictRules) {
      assert.equal(config.rules[rule], undefined, `${file}: ${rule}`);
    }
    assert.notEqual(config.linterOptions.noInlineConfig, true, file);
  }

  for (const file of files) {
    const config = await eslint.calculateConfigForFile(file);
    for (const rule of strictRules) {
      assert.equal(config.rules[rule]?.[0], 2, `${file}: ${rule}`);
    }
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    for (const rule of sharedRules) {
      assert.equal(config.rules[rule]?.[0], 2, `${file}: ${rule}`);
      assert.deepEqual(config.rules[rule], neighbor.rules[rule], `${file}: ${rule}`);
    }
    assert.equal(config.settings['boundaries/root-path'], repo, file);
    for (const key of ['boundaries/include', 'boundaries/elements']) {
      assert.deepEqual(config.settings[key], neighbor.settings[key], `${file}: ${key}`);
    }
  }
});
