import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../apps/web');
const eslint = new ESLint({ cwd });
const publicRoutes = [
  'app/(public)/layout.tsx',
  ...['forgot-password', 'login', 'signup'].flatMap((route) => [
    `app/(public)/${route}/page.tsx`,
    `app/(public)/${route}/[...missing]/page.tsx`,
  ]),
];
const authLayer = [
  'components/auth-layer.tsx',
  'components/auth-layer-screen.tsx',
  'components/use-auth-layer.ts',
];
const strictRule = 'outerkit/no-unnamed-effect';
const boundaryRule = 'boundaries/dependencies';

void test('strict Outerkit covers public routes and their auth layer', async () => {
  const rootLayout = await eslint.calculateConfigForFile('app/layout.tsx');
  const provider = await eslint.calculateConfigForFile(
    'components/next-tamagui-provider-client.tsx',
  );
  for (const config of [rootLayout, provider]) {
    assert.equal(config.rules[strictRule], undefined);
    assert.notEqual(config.linterOptions.noInlineConfig, true);
  }
  assert.equal(rootLayout.rules[boundaryRule]?.[0], 2);

  for (const file of [...publicRoutes, ...authLayer]) {
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    if (publicRoutes.includes(file)) {
      assert.equal(config.rules['import-x/no-default-export'], undefined, file);
    }
    assert.deepEqual(config.rules[boundaryRule], rootLayout.rules[boundaryRule], file);
  }
});
