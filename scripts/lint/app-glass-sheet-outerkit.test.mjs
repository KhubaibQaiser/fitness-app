import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const workspace = 'packages/app';
const eslint = new ESLint({ cwd: path.resolve(import.meta.dirname, '../..', workspace) });
const folder = 'src/glass-deck';
const files = [
  'gd-inert.test.ts',
  'gd-inert.ts',
  'gd-sheet/gd-sheet-types.ts',
  'gd-sheet/gd-sheet.test.tsx',
  'use-gd-keyboard-height.native.ts',
  'gd-sheet/use-gd-sheet-box.native.test.ts',
  'gd-sheet/use-gd-sheet-box.native.ts',
  'gd-sheet/use-gd-sheet-focus.test.ts',
  'gd-sheet/use-gd-sheet-focus.ts',
  'gd-sheet/use-gd-sheet-held-key.ts',
  'gd-sheet/use-gd-sheet-inert.test.ts',
  'gd-sheet/use-gd-sheet-inert.ts',
  'gd-sheet/use-gd-sheet-motion.native.ts',
  'gd-sheet/use-gd-sheet-pause.ts',
  'gd-sheet/use-gd-sheet-presence.test.ts',
  'gd-sheet/use-gd-sheet-presence.ts',
  'gd-sheet/use-gd-sheet.test.ts',
  'gd-sheet/use-gd-sheet.ts',
];

const strictRule = 'outerkit/no-unnamed-effect';
const boundary = 'boundaries/dependencies';

void test('strict Outerkit covers Glass Deck sheet behavior helpers without expanding to held renderers', async () => {
  const heldFiles = [
    'gd-sheet/gd-sheet.native.tsx',
    'gd-sheet/gd-sheet.tsx',
    'gd-screen-scroll/gd-screen-scroll.tsx',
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
