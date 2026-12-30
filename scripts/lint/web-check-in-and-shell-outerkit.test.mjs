import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../apps/web');
const eslint = new ESLint({ cwd });
const strictRule = 'outerkit/no-unnamed-effect';
const boundaryRule = 'boundaries/dependencies';

void test('strict Outerkit covers the Check-In and Shell browser tests and preserves web boundaries', async () => {
  const neighbor = await eslint.calculateConfigForFile('components/check-in-save.test.tsx');
  assert.equal(neighbor.rules[strictRule], undefined);
  assert.equal(neighbor.rules[boundaryRule]?.[0], 2);

  for (const file of [
    'components/check-in-bar-leave.test.tsx',
    'components/check-in-body-fat.test.tsx',
    'components/check-in-cannot-load.test.tsx',
    'components/shell-one-nav.test.tsx',
    'components/shell-url-leaves.test.tsx',
    'components/web-test-animations.ts',
  ]) {
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    assert.deepEqual(config.rules[boundaryRule], neighbor.rules[boundaryRule], file);
  }
});
