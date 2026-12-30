import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../apps/web');
const eslint = new ESLint({ cwd });
const strictRule = 'outerkit/no-unnamed-effect';
const boundaryRule = 'boundaries/dependencies';

void test('strict Outerkit covers the web calendar and shared-control tests and preserves web boundaries', async () => {
  const neighbor = await eslint.calculateConfigForFile('components/plan-waiting-changes.test.tsx');
  assert.equal(neighbor.rules[strictRule], undefined);
  assert.equal(neighbor.rules[boundaryRule]?.[0], 2);

  for (const file of [
    'components/calendar-deck.test.tsx',
    'components/dev-calendar-page.test.tsx',
    'components/gd-segment-press.test.tsx',
    'components/gd-stops.test.tsx',
    'components/gd-tooltip.test.tsx',
    'components/kit-f5a.test.tsx',
    'components/kit-f5c.test.tsx',
    'components/kit-f5e.test.tsx',
    'components/kit-forms.test.tsx',
    'components/weave-line-motion.test.tsx',
  ]) {
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    assert.deepEqual(config.rules[boundaryRule], neighbor.rules[boundaryRule], file);
  }
});
