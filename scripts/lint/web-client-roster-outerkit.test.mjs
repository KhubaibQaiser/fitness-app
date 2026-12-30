import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../apps/web');
const eslint = new ESLint({ cwd });
const strictRule = 'outerkit/no-unnamed-effect';
const boundaryRule = 'boundaries/dependencies';

void test('strict Outerkit covers Client Page and roster browser interaction tests and preserves web boundaries', async () => {
  const neighbor = await eslint.calculateConfigForFile('components/client-route-loading.test.tsx');
  assert.equal(neighbor.rules[strictRule], undefined);
  assert.equal(neighbor.rules[boundaryRule]?.[0], 2);

  for (const file of [
    'components/client-page-pdf-name.test.tsx',
    'components/client-page-uncovered.test.tsx',
    'components/client-page-v3.test.tsx',
    'components/clients-keys.test.tsx',
    'components/clients-row-motion.test.tsx',
    'components/use-client-page-test-layout.ts',
  ]) {
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    assert.deepEqual(config.rules[boundaryRule], neighbor.rules[boundaryRule], file);
  }
});
