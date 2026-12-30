import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../apps/web');
const eslint = new ESLint({ cwd });
const strictRule = 'outerkit/no-unnamed-effect';
const boundaryRule = 'boundaries/dependencies';
const defaultExportRule = 'import-x/no-default-export';

void test('strict Outerkit covers the web brand and splash and preserves web boundaries', async () => {
  const neighbor = await eslint.calculateConfigForFile('components/plan-waiting-changes.test.tsx');
  assert.equal(neighbor.rules[strictRule], undefined);
  assert.equal(neighbor.rules[boundaryRule]?.[0], 2);

  for (const file of [
    'components/brand-splash.tsx',
    'components/tenant-brand-sync.tsx',
    'components/tenant-brand-sync.test.tsx',
    'components/use-tenant-brand-sync.ts',
    'lib/splash-scene.test.ts',
  ]) {
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    if (!file.endsWith('.test.tsx')) assert.equal(config.rules[defaultExportRule]?.[0], 2, file);
    assert.deepEqual(config.rules[boundaryRule], neighbor.rules[boundaryRule], file);
  }
});
