import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../packages/app');
const eslint = new ESLint({ cwd });
const strictRule = 'outerkit/no-unnamed-effect';
const boundaryRule = 'boundaries/dependencies';

void test('strict Outerkit covers the New Client intake steps, review, and form helpers and preserves app boundaries', async () => {
  const neighbor = await eslint.calculateConfigForFile(
    'src/features/intake-deck/use-intake-save.ts',
  );
  assert.equal(neighbor.rules[strictRule], undefined);
  assert.equal(neighbor.rules[boundaryRule]?.[0], 2);

  for (const entry of [
    'components/intake-activity.tsx',
    'intake-birth-date.test.tsx',
    'components/intake-chart-view.tsx',
    'intake-chart.test.ts',
    'intake-chart.ts',
    'components/intake-chip.tsx',
    'components/intake-error-summary.tsx',
    'components/intake-field-error.tsx',
    'components/intake-field.tsx',
    'components/intake-icon.tsx',
    'intake-numbers.ts',
    'intake-pick.ts',
    'intake-preview.ts',
    'intake-review.test.ts',
    'intake-review.ts',
    'components/intake-safety-lines.tsx',
    'intake-safety.test.ts',
    'intake-safety.ts',
    'intake-sex-label.test.ts',
    'components/intake-step-body/intake-step-body.tsx',
    'components/intake-step-body/components/intake-step-client.tsx',
    'components/intake-step-body/components/intake-step-control.tsx',
    'components/intake-step-body/components/intake-step-diet.tsx',
    'components/intake-step-body/components/intake-step-goal.tsx',
    'components/intake-step-body/components/intake-step-review.tsx',
    'components/intake-switch-row.tsx',
    'intake-validate.test.ts',
    'intake-validate.ts',
  ]) {
    const file = `src/features/intake-deck/${entry}`;
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    assert.deepEqual(config.rules[boundaryRule], neighbor.rules[boundaryRule], file);
    for (const key of ['boundaries/root-path', 'boundaries/include', 'boundaries/elements']) {
      assert.deepEqual(config.settings[key], neighbor.settings[key], `${file}: ${key}`);
    }
  }
});
