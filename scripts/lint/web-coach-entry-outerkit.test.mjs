import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../apps/web');
const eslint = new ESLint({ cwd });
const strictRule = 'outerkit/no-unnamed-effect';
const boundaryRule = 'boundaries/dependencies';
const defaultExportRule = 'import-x/no-default-export';

void test('strict Outerkit covers the coach entry layouts and nutrition redirect', async () => {
  const routes = [
    'app/(coach)/layout.tsx',
    'app/(coach)/(viewport)/layout.tsx',
    'app/(coach)/(panel)/layout.tsx',
    'app/(coach)/(panel)/settings/nutrition/page.tsx',
  ];
  const excluded = [
    'app/layout.tsx',
    'app/(coach)/coach-shell.tsx',
    'app/(coach)/use-dock-prefetch.ts',
    'app/(coach)/(panel)/settings/meal-planner/page.tsx',
  ];
  const neighbor = await eslint.calculateConfigForFile('app/dev/calendar/page.tsx');
  assert.equal(neighbor.rules[boundaryRule]?.[0], 2);

  for (const file of excluded) {
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule], undefined, file);
  }

  for (const file of routes) {
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    assert.equal(config.rules[defaultExportRule], undefined, file);
    assert.deepEqual(config.rules[boundaryRule], neighbor.rules[boundaryRule], file);
  }

  const adapter = await eslint.calculateConfigForFile('app/(coach)/dock-prefetch.tsx');
  assert.equal(adapter.rules[strictRule]?.[0], 2);
  assert.equal(adapter.rules[defaultExportRule]?.[0], 2);
  assert.deepEqual(adapter.rules[boundaryRule], neighbor.rules[boundaryRule]);
});
