import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const cwd = path.resolve(import.meta.dirname, '../../packages/ui');
const eslint = new ESLint({ cwd });
const folder = 'src/glass-deck';
const files = [
  'gd-weigh-in-chart/components/gd-chart-axes/gd-chart-axes.tsx',
  'gd-weigh-in-chart/components/gd-chart-layers.tsx',
  'gd-chart-maths.test.ts',
  'gd-chart-maths.ts',
  'gd-weigh-in-chart/components/gd-chart-model-layers/gd-chart-model-layers.tsx',
  'gd-chart-model.test.ts',
  'gd-chart-model.ts',
  'gd-weigh-in-chart/components/gd-chart-note/gd-chart-note.tsx',
  'gd-weigh-in-chart/components/gd-chart-model-layers/components/gd-chart-visit-marks.tsx',
  'gd-weigh-in-chart/components/gd-chart-model-layers/components/gd-chart-weave-threads/gd-chart-weave-threads.tsx',
  'gd-chart-weave.test.ts',
  'gd-chart-weave.ts',
  'gd-weigh-in-chart/gd-weigh-in-chart.tsx',
  'gd-weigh-in-chart/components/gd-chart-axes/use-gd-chart-axes.ts',
  'gd-weigh-in-chart/use-gd-chart-draw.ts',
  'gd-weigh-in-chart/use-gd-chart-draw.native.ts',
  'gd-weigh-in-chart/components/gd-chart-note/components/gd-dashed-line.tsx',
  'gd-weigh-in-chart/components/gd-chart-model-layers/components/gd-chart-weave-threads/use-gd-weave-paths.ts',
];
const strictRule = '@typescript-eslint/no-unsafe-type-assertion';
const guards = ['boundaries/dependencies', 'no-restricted-globals', 'no-restricted-syntax'];

void test('strict Outerkit covers the exact Glass Deck weigh-in chart paths', async () => {
  const outside = `${folder}/gd-week-ring/gd-week-ring.native.tsx`;
  const neighbor = await eslint.calculateConfigForFile(outside);
  assert.equal(neighbor.rules[strictRule], undefined, outside);
  assert.notEqual(neighbor.linterOptions.noInlineConfig, true, outside);
  for (const rule of guards) {
    assert.equal(neighbor.rules[rule]?.[0], 2, rule);
  }

  for (const name of files) {
    const file = `${folder}/${name}`;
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
    for (const rule of guards) {
      assert.deepEqual(config.rules[rule], neighbor.rules[rule], `${file} (${rule})`);
    }
    for (const key of ['boundaries/root-path', 'boundaries/include', 'boundaries/elements']) {
      assert.deepEqual(config.settings[key], neighbor.settings[key], `${file} (${key})`);
    }
  }
});

void test('strict Outerkit covers the focused web chart draw test', async () => {
  const web = new ESLint({ cwd: path.resolve(import.meta.dirname, '../../apps/web') });
  const file = 'components/gd-chart-draw.test.tsx';
  const neighbor = await web.calculateConfigForFile('components/plan-waiting-changes.test.tsx');
  const config = await web.calculateConfigForFile(file);
  assert.ok(
    rootConfig.some(
      (entry) => entry.files?.flat().includes(`apps/web/${file}`) && entry.rules?.[strictRule],
    ),
    file,
  );
  assert.equal(neighbor.rules[strictRule], undefined);
  assert.equal(config.rules[strictRule]?.[0], 2, file);
  assert.equal(config.linterOptions.noInlineConfig, true, file);
  assert.equal(neighbor.rules['boundaries/dependencies']?.[0], 2);
  assert.deepEqual(
    config.rules['boundaries/dependencies'],
    neighbor.rules['boundaries/dependencies'],
  );
});
