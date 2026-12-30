import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../apps/web');
const eslint = new ESLint({ cwd });
const strictRule = 'outerkit/no-unnamed-effect';
const boundaryRule = 'boundaries/dependencies';

void test('strict Outerkit covers web save, refresh, and session failure tests and preserves web boundaries', async () => {
  const neighbor = await eslint.calculateConfigForFile('components/plan-waiting-changes.test.tsx');
  assert.equal(neighbor.rules[strictRule], undefined);
  assert.equal(neighbor.rules[boundaryRule]?.[0], 2);

  for (const file of [
    'components/failed-refresh.test.tsx',
    'components/failed-saves-app.test.tsx',
    'components/failure-parts.test.tsx',
    'components/status-disc-motion.test.tsx',
    'components/session-end-page.test.tsx',
    'components/shell-f6-fix.test.tsx',
  ]) {
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    assert.deepEqual(config.rules[boundaryRule], neighbor.rules[boundaryRule], file);
  }
});
