import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const workspace = 'packages/app';
const eslint = new ESLint({ cwd: path.resolve(import.meta.dirname, '../..', workspace) });
const folder = 'src/features/today-deck';
const files = [
  'today-deck-copy.ts',
  'today-deck-data.test.ts',
  'today-deck-data.ts',
  'today-deck-drag.test.ts',
  'today-deck-drag.ts',
  'today-deck-queue.test.ts',
  'today-deck-queue.ts',
  'today-fixture-context.ts',
  'components/today-fixture-frame.tsx',
  'today-fixtures.test.ts',
  'today-fixtures.ts',
  'today-motion-style.native.ts',
  'today-motion-style.ts',
  'today-native-frames.test.ts',
  'today-native-frames.ts',
  'today-note-html.test.ts',
  'today-note-html.ts',
  'today-note-props.ts',
  'today-note-web-css.ts',
  'components/today-note/today-note.native.tsx',
  'components/today-note/today-note.tsx',
  'components/today-notes-line/today-notes-line.native.tsx',
  'components/today-notes-line/today-notes-line.tsx',
  'today-token-moves.test.ts',
  'today-token-moves.ts',
  'today-view-handle.ts',
  'use-today-fixture.ts',
];
const strictRule = 'outerkit/no-unnamed-effect';

void test('strict Outerkit applies to Today Deck foundations without expanding to layout or the screen hook', async () => {
  const sibling = await eslint.calculateConfigForFile(`${folder}/today-deck-layout.ts`);
  assert.equal(sibling.rules[strictRule], undefined);
  assert.notEqual(sibling.linterOptions.noInlineConfig, true);

  const model = await eslint.calculateConfigForFile(`${folder}/use-today-screen.ts`);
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
