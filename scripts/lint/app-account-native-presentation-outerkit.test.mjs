import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const workspace = 'packages/app';
const eslint = new ESLint({ cwd: path.resolve(import.meta.dirname, '../..', workspace) });
const folder = 'src/features/account';
const files = [
  'components/account-about-well/account-about-well.native.tsx',
  'components/account-blocks.native.tsx',
  'components/account-device-well/account-device-well.native.tsx',
  'components/account-fold.native.tsx',
  'components/account-kv-row.native.tsx',
  'components/account-meal-well/account-meal-well.native.tsx',
  'account-motion.native.ts',
  'components/account-profile-well/account-profile-well.native.tsx',
  'components/account-rise.native.tsx',
  'account-screen.native.tsx',
  'components/account-setting-row/account-setting-row.native.tsx',
  'components/account-units-well/account-units-well.native.tsx',
  'components/account-who/account-who.native.tsx',
  'use-account-fold.native.ts',
  'use-account-look.native.ts',
  'use-account-native-screen.native.ts',
  'use-account-rise.native.ts',
];

const strictRule = 'outerkit/no-unnamed-effect';
const boundary = 'boundaries/dependencies';

void test('strict Outerkit covers the native Account presentation without expanding to held web and privacy paths', async () => {
  const heldFiles = [
    'account-screen.tsx',
    'components/account-about-well/account-about-well.tsx',
    'privacy-copy.ts',
  ];
  const sibling = await eslint.calculateConfigForFile(`${folder}/${heldFiles[0]}`);
  assert.equal(sibling.rules[boundary]?.[0], 2);
  for (const file of heldFiles) {
    const relative = `${folder}/${file}`;
    const config = await eslint.calculateConfigForFile(relative);
    assert.equal(config.rules[strictRule], undefined, relative);
    assert.notEqual(config.linterOptions.noInlineConfig, true, relative);
  }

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
    assert.deepEqual(config.rules[boundary], sibling.rules[boundary], relative);
    assert.deepEqual(
      config.rules['no-restricted-syntax'],
      sibling.rules['no-restricted-syntax'],
      relative,
    );
  }
});
