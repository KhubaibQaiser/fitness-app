import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const workspace = 'packages/app';
const cwd = path.resolve(import.meta.dirname, '../..', workspace);
const eslint = new ESLint({ cwd });
const folder = 'src/glass-deck';
const files = [
  'gd-button/components/gd-button-ring/gd-button-ring.native.tsx',
  'gd-button/components/gd-button-ring/gd-button-ring.test.ts',
  'gd-button/components/gd-button-ring/gd-button-ring.tsx',
  'gd-button/gd-button.tsx',
  'gd-field/components/gd-field-message/gd-field-message.native.test.ts',
  'gd-field/components/gd-field-message/gd-field-message.native.tsx',
  'gd-field/components/gd-field-message/gd-field-message.tsx',
  'gd-field/gd-field-ring.ts',
  'gd-leaving-context.ts',
  'gd-password-reveal/gd-password-reveal.native.tsx',
  'gd-password-reveal/gd-password-reveal.tsx',
  'gd-pressable/gd-pressable-types.ts',
  'gd-pressable/gd-pressable.native.tsx',
  'gd-pressable/gd-pressable.test.tsx',
  'gd-pressable/gd-pressable.tsx',
  'gd-password-reveal/gd-reveal-props.ts',
  'gd-shake/gd-shake-types.ts',
  'gd-shake/gd-shake.native.tsx',
  'gd-shake/gd-shake.tsx',
  'use-gd-form-colors.ts',
  'gd-shake/use-gd-shake.native.ts',
  'gd-shake/use-gd-shake.test.ts',
  'gd-shake/use-gd-shake.ts',
];

const strictRule = 'outerkit/no-unnamed-effect';
const boundary = 'boundaries/dependencies';

void test('strict Outerkit covers Glass Deck controls and feedback without expanding to held implementations', async () => {
  const heldFiles = [
    'gd-field/gd-field.native.tsx',
    'gd-screen-scroll/gd-screen-scroll.tsx',
    'gd-screen-scroll/gd-screen-scroll.native-parity.test.ts',
  ];
  const sibling = await eslint.calculateConfigForFile(`${folder}/${heldFiles[0]}`);
  assert.equal(sibling.rules[boundary]?.[0], 2);
  for (const file of heldFiles) {
    const relative = `${folder}/${file}`;
    assert.ok(existsSync(path.join(cwd, relative)), relative);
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
