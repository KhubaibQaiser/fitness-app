import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const workspace = 'packages/app';
const eslint = new ESLint({ cwd: path.resolve(import.meta.dirname, '../..', workspace) });
const folder = 'src/features/account';
const files = [
  'account-copy.test.ts',
  'account-copy.ts',
  'components/account-device-well/account-device-well.tsx',
  'components/account-error-line/account-error-line.tsx',
  'account-failed-saves.ts',
  'components/account-profile-well/account-profile-well.tsx',
  'components/account-setting-row/account-setting-row.tsx',
  'components/account-units-well/account-units-well.tsx',
  'components/account-who/account-who.tsx',
  'unit-save-queue.test.ts',
  'unit-save-queue.ts',
  'use-account-deck.ts',
  'use-account-toast-rows.ts',
  'use-has-left.ts',
];
const strictRule = 'outerkit/no-unnamed-effect';

void test('strict Outerkit applies to Account support without expanding to the screen or model', async () => {
  const sibling = await eslint.calculateConfigForFile(`${folder}/account-screen.tsx`);
  assert.equal(sibling.rules[strictRule], undefined);
  assert.notEqual(sibling.linterOptions.noInlineConfig, true);

  const model = await eslint.calculateConfigForFile(`${folder}/use-account-screen.ts`);
  assert.equal(model.rules[strictRule], undefined);
  assert.notEqual(model.linterOptions.noInlineConfig, true);

  for (const file of files) {
    const relative = `${folder}/${file}`;
    const exactPath = `${workspace}/${relative}`;
    assert.ok(
      rootConfig.some(
        (config) => config.files?.flat().includes(exactPath) && config.rules?.[strictRule],
      ),
      exactPath,
    );

    const config = await eslint.calculateConfigForFile(relative);
    assert.equal(config.rules[strictRule]?.[0], 2, relative);
    assert.equal(config.linterOptions.noInlineConfig, true, relative);
    for (const rule of [
      'boundaries/dependencies',
      'no-restricted-imports',
      'no-restricted-syntax',
    ]) {
      assert.equal(config.rules[rule]?.[0], 2, relative);
      assert.deepEqual(config.rules[rule], sibling.rules[rule], relative);
    }
  }
});
