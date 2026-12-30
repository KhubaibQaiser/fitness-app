import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../apps/web');
const eslint = new ESLint({ cwd });
const strictRule = 'outerkit/no-unnamed-effect';
const boundaryRule = 'boundaries/dependencies';

void test('strict Outerkit covers the web route wiring tests and preserves web boundaries', async () => {
  const neighbor = await eslint.calculateConfigForFile('components/plan-waiting-changes.test.tsx');
  assert.equal(neighbor.rules[strictRule], undefined);
  assert.equal(neighbor.rules[boundaryRule]?.[0], 2);

  for (const file of [
    'components/address-params.test.tsx',
    'components/client-page-address.test.tsx',
    'components/clients-address-history.test.tsx',
    'components/clients-url-deck.test.tsx',
    'components/coach-layout.test.tsx',
    'components/frame-transitions.test.tsx',
    'components/layout-boundaries.test.tsx',
    'components/shell-route-replay.test.tsx',
    'components/shell-route-transition.test.tsx',
    'components/use-in-browser.test.tsx',
    'components/use-route-test-model.ts',
  ]) {
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    assert.deepEqual(config.rules[boundaryRule], neighbor.rules[boundaryRule], file);
  }
});
