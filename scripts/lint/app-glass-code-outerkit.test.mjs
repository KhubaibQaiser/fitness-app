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
  'gd-code-cells/components/gd-code-caret/gd-code-caret.native.tsx',
  'gd-code-cells/components/gd-code-cell/gd-code-cell.native.tsx',
  'gd-code-cells/components/gd-code-cell/gd-code-cell.tsx',
  'gd-code-cells/gd-code-cells-types.ts',
  'gd-code-cells/gd-code-cells.native.tsx',
  'gd-code-cells/gd-code-cells.test.ts',
  'gd-code-cells/gd-code-cells.tsx',
  'gd-code-cells/components/gd-code-digit/gd-code-digit.native.tsx',
  'gd-code-cells/components/gd-code-digit/gd-code-digit.test.ts',
  'gd-code-cells/components/gd-code-digit/gd-code-digit.tsx',
  'gd-code-cells/components/gd-code-caret/use-gd-caret.native.ts',
  'gd-code-cells/use-gd-code-cells.ts',
  'gd-code-cells/use-gd-code-digits.ts',
  'gd-code-cells/use-gd-code-pattern.test.ts',
  'gd-code-cells/use-gd-code-pattern.ts',
  'gd-code-cells/components/gd-code-digit/use-gd-digit-arrive.native.ts',
  'gd-code-cells/components/gd-code-digit/use-gd-digit-arrive.test.tsx',
  'gd-code-cells/components/gd-code-digit/use-gd-digit-arrive.ts',
];

const strictRule = 'outerkit/no-unnamed-effect';
const boundary = 'boundaries/dependencies';

void test('strict Outerkit covers Glass Deck verification code controls without expanding to neighboring held files', async () => {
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
