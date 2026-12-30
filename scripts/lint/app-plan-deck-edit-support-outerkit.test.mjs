import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const workspace = 'packages/app';
const eslint = new ESLint({ cwd: path.resolve(import.meta.dirname, '../..', workspace) });
const folder = 'src/features/plan-deck';
const files = [
  'plan-deck-drawn.test.ts',
  'plan-deck-drawn.ts',
  'plan-deck-edit-css.ts',
  'plan-deck-edit-fixture.ts',
  'components/plan-deck-fit/plan-deck-fit.tsx',
  'components/plan-deck-ground/plan-deck-ground.test.tsx',
  'components/plan-deck-ground/plan-deck-ground.tsx',
  'components/plan-deck-head/plan-deck-head.test.tsx',
  'components/plan-deck-head/plan-deck-head.tsx',
  'components/plan-deck-leave-sheet.tsx',
  'components/plan-deck-option-sheet/plan-deck-option-sheet.tsx',
  'plan-deck-options.test.ts',
  'plan-deck-options.ts',
  'plan-deck-review.test.ts',
  'plan-deck-review.ts',
  'components/plan-deck-save-bar.tsx',
  'plan-deck-save-css.test.ts',
  'plan-deck-save-css.ts',
  'plan-deck-save-words.test.ts',
  'plan-deck-save-words.ts',
  'plan-deck-web-css.test.ts',
  'plan-deck-web-css.ts',
  'use-plan-deck-confirm.ts',
  'use-plan-deck-save.test.tsx',
  'use-plan-deck-save.ts',
];

const strictRule = 'outerkit/no-unnamed-effect';
const boundary = 'boundaries/dependencies';

void test('strict Outerkit covers Plan Deck edit and save feedback support without expanding to held queue and readers', async () => {
  const heldFiles = [
    'plan-deck-changes.ts',
    'plan-deck-failed-saves.ts',
    'use-plan-deck-changes.ts',
    'use-plan-deck-draft.ts',
    'use-plan-deck.ts',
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
