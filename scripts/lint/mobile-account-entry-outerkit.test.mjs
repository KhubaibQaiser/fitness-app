import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const repo = path.resolve(import.meta.dirname, '../..');
const mobile = path.join(repo, 'apps/mobile');
const files = [
  'app/(coach)/(account)/settings/index.tsx',
  'app/(coach)/(account)/settings/nutrition.tsx',
  'src/__tests__/account-visit.test.tsx',
  'src/__tests__/account-native-screen.test.tsx',
  'src/__tests__/account-nutrition-redirect.test.tsx',
];
const neighbor = path.join(mobile, 'app/(coach)/(account)/_layout.tsx');
const strictRule = 'outerkit/no-unnamed-effect';
const assertionRule = '@typescript-eslint/no-unsafe-type-assertion';
const defaultRule = 'import-x/no-default-export';
const boundaryRule = 'boundaries/dependencies';

void test('strict Expo lint covers Account and nutrition entry routes and their tests', async () => {
  for (const cwd of [repo, mobile]) {
    const eslint = new ESLint({ cwd });
    const outside = await eslint.calculateConfigForFile(neighbor);
    assert.equal(outside.rules[strictRule], undefined, cwd);
    assert.equal(outside.rules[assertionRule], undefined, cwd);
    assert.notEqual(outside.linterOptions.noInlineConfig, true, cwd);
    assert.equal(outside.rules[boundaryRule]?.[0], 2, cwd);

    for (const file of files) {
      const config = await eslint.calculateConfigForFile(path.join(mobile, file));
      assert.equal(config.rules[strictRule]?.[0], 2, file);
      assert.equal(config.rules[assertionRule]?.[0], 2, file);
      assert.equal(config.linterOptions.noInlineConfig, true, file);
      assert.equal(config.rules[defaultRule]?.[0], file.startsWith('app/') ? undefined : 2, file);
      assert.deepEqual(config.rules[boundaryRule], outside.rules[boundaryRule], file);
      for (const key of ['boundaries/root-path', 'boundaries/include', 'boundaries/elements']) {
        assert.deepEqual(config.settings[key], outside.settings[key], `${file}: ${key}`);
      }
    }
  }
});
