import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../apps/web');
const eslint = new ESLint({ cwd });
const strictRule = 'outerkit/no-unnamed-effect';
const boundaryRule = 'boundaries/dependencies';
const defaultExportRule = 'import-x/no-default-export';

void test('strict Outerkit covers web shell adapters without changing route boundaries', async () => {
  const neighbor = await eslint.calculateConfigForFile('app/(coach)/use-dock-prefetch.ts');
  assert.equal(neighbor.rules[strictRule], undefined);
  assert.equal(neighbor.rules[boundaryRule]?.[0], 2);

  for (const file of [
    'components/app-navigation-wrappers.test.tsx',
    'components/route-group-frames.test.tsx',
    'components/toast-feedback.test.tsx',
    'components/next-tamagui-provider.test.tsx',
    'components/next-tamagui-provider.tsx',
    'components/next-tamagui-provider-client.tsx',
    'components/use-web-style-insertion.ts',
    'components/web-app-providers.tsx',
    'components/web-toast-host.tsx',
    'instrumentation-client.ts',
  ]) {
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    assert.deepEqual(config.rules[boundaryRule], neighbor.rules[boundaryRule], file);
  }

  const provider = await eslint.calculateConfigForFile('components/web-app-providers.tsx');
  assert.equal(provider.rules[defaultExportRule]?.[0], 2);
  const shell = await eslint.calculateConfigForFile('app/(coach)/coach-shell.tsx');
  assert.equal(shell.rules[strictRule], undefined);
});
