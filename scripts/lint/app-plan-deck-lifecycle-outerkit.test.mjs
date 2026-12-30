import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const workspace = 'packages/app';
const eslint = new ESLint({ cwd: path.resolve(import.meta.dirname, '../..', workspace) });
const folder = 'src/features/plan-deck';
const files = [
  'components/plan-deck-add-sheet/components/plan-deck-add-snack.tsx',
  'components/plan-deck-count.tsx',
  'plan-deck-draft.test.ts',
  'plan-deck-draft.ts',
  'components/plan-deck-live.tsx',
  'components/plan-deck-name-field.tsx',
  'plan-deck-new-draft.test.ts',
  'plan-deck-new-draft.ts',
  'components/plan-deck-rename-sheet.tsx',
  'plan-deck-rules.test.ts',
  'plan-deck-rules.ts',
  'plan-deck-shown.ts',
  'components/plan-deck-snack-card.tsx',
  'components/plan-deck-snack-empty.tsx',
  'plan-deck-snack-parts.test.tsx',
  'plan-deck-snacks.test.ts',
  'plan-deck-snacks.ts',
  'components/plan-deck-stepper.tsx',
  'use-plan-deck-count.test.ts',
  'use-plan-deck-count.ts',
  'use-plan-deck-meal-count.ts',
  'use-plan-deck-not-published.test.ts',
  'use-plan-deck-not-published.ts',
  'use-plan-deck-visit.ts',
];
const strictRule = 'outerkit/no-unnamed-effect';

void test('strict Outerkit applies to Plan Deck lifecycle helpers without expanding to publishing or the draft writer', async () => {
  const sibling = await eslint.calculateConfigForFile(`${folder}/use-plan-deck-publish.ts`);
  assert.equal(sibling.rules[strictRule], undefined);
  assert.notEqual(sibling.linterOptions.noInlineConfig, true);

  const model = await eslint.calculateConfigForFile(`${folder}/use-plan-deck-new-draft.ts`);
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
