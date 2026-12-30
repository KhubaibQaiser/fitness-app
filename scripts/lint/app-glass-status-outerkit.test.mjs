import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const workspace = 'packages/app';
const eslint = new ESLint({ cwd: path.resolve(import.meta.dirname, '../..', workspace) });
const folder = 'src/glass-deck';
const files = [
  'gd-empty-enter/gd-empty-enter.native.tsx',
  'gd-empty-enter/gd-empty-enter.tsx',
  'gd-empty-note/gd-empty-note.tsx',
  'gd-offline-fold.test.ts',
  'gd-offline-fold.tsx',
  'gd-offline-pill.test.ts',
  'gd-offline-pill.tsx',
  'gd-page-note-box.test.ts',
  'gd-page-note-box.ts',
  'gd-skeleton-block/gd-skeleton-block-types.ts',
  'gd-skeleton-block/gd-skeleton-block.native.tsx',
  'gd-skeleton-block/gd-skeleton-block.tsx',
  'gd-status-motion.test.tsx',
  'gd-well-section/gd-well-section.native-parity.test.ts',
  'gd-well-section/gd-well-section.native.tsx',
  'gd-well-section/gd-well-section.tsx',
  'gd-well-section/gd-well-web-css.test.ts',
  'gd-well-section/gd-well-web-css.ts',
  'use-gd-breath.native.ts',
  'use-gd-breath.ts',
  'gd-empty-enter/use-gd-empty-enter.native.ts',
  'gd-empty-enter/use-gd-empty-enter.ts',
  'gd-skeleton-block/use-gd-skeleton-fill.ts',
  'gd-well-section/use-gd-well-section.native.ts',
  'gd-well-section/use-gd-well-shadow.native.ts',
];

const strictRule = 'outerkit/no-unnamed-effect';
const boundary = 'boundaries/dependencies';

void test('strict Outerkit covers Glass Deck status presentation without expanding to held motion and text modules', async () => {
  const heldFiles = [
    'gd-enter-types.ts',
    'gd-screen-scroll/gd-screen-scroll.tsx',
    'gd-empty-note/use-gd-empty-note.ts',
    'gd-spring-enter/use-gd-spring-enter.ts',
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
