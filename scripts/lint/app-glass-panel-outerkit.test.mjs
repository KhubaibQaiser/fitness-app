import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const workspace = 'packages/app';
const eslint = new ESLint({ cwd: path.resolve(import.meta.dirname, '../..', workspace) });
const folder = 'src/glass-deck';
const files = [
  'gd-bar-rest.test.ts',
  'gd-form-panel-types.ts',
  'gd-form-panel-web-css.test.ts',
  'gd-form-panel-web-css.ts',
  'gd-form-panel.native.tsx',
  'gd-form-panel.test.ts',
  'gd-panel-content.tsx',
  'gd-panel-copy.test.ts',
  'gd-panel-copy.ts',
  'gd-panel-leaving.native.test.ts',
  'gd-panel-leaving.native.tsx',
  'gd-panel-settled.test.ts',
  'gd-panel-settled.ts',
  'use-gd-panel-leave.test.ts',
  'use-gd-panel-leave.ts',
  'use-gd-panel-resize.test.ts',
  'use-gd-panel-resize.ts',
];

const strictRule = 'outerkit/no-unnamed-effect';
const boundary = 'boundaries/dependencies';

void test('strict Outerkit covers Glass Deck form panel helpers without expanding to deferred exchange and rendering modules', async () => {
  const heldFiles = [
    'gd-enter-types.ts',
    'gd-form-panel.tsx',
    'use-gd-panel-exchange.ts',
    'use-gd-panel.native.ts',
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
