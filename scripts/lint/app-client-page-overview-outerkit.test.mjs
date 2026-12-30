import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../packages/app');
const eslint = new ESLint({ cwd });
const strictRule = 'outerkit/no-unnamed-effect';
const boundaryRule = 'boundaries/dependencies';

void test('strict Outerkit covers Client Page facts, chart and progress presentation and preserves app boundaries', async () => {
  const neighbor = await eslint.calculateConfigForFile(
    'src/features/client-page/use-client-page-progress.ts',
  );
  assert.equal(neighbor.rules[strictRule], undefined);
  assert.equal(neighbor.rules[boundaryRule]?.[0], 2);

  for (const entry of [
    'components/client-page-birth-date-step.tsx',
    'client-page-chart.ts',
    'components/client-page-details.tsx',
    'client-page-facts.test.ts',
    'client-page-facts.ts',
    'components/client-page-figure.tsx',
    'components/client-page-metric-skeleton.tsx',
    'client-page-progress-css.ts',
    'components/client-page-progress-section/components/client-page-progress-figure.tsx',
    'components/client-page-progress-section/components/client-page-progress-root.tsx',
    'components/client-page-progress-section/client-page-progress-section.tsx',
    'components/client-page-progress-section/components/client-page-progress-skeleton.tsx',
    'client-page-progress.ts',
    'client-page-skeleton-css.ts',
    'components/client-page-skeleton.tsx',
    'use-client-page-chart.ts',
  ]) {
    const file = `src/features/client-page/${entry}`;
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    assert.deepEqual(config.rules[boundaryRule], neighbor.rules[boundaryRule], file);
    for (const key of ['boundaries/root-path', 'boundaries/include', 'boundaries/elements']) {
      assert.deepEqual(config.settings[key], neighbor.settings[key], `${file}: ${key}`);
    }
  }
});
