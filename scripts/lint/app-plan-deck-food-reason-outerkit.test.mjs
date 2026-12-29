import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const workspace = 'packages/app';
const eslint = new ESLint({ cwd: path.resolve(import.meta.dirname, '../..', workspace) });
const folder = 'src/features/plan-deck';
const files = [
  'plan-deck-add-choice.tsx',
  'plan-deck-add-sheet.tsx',
  'plan-deck-added.tsx',
  'plan-deck-amount.test.ts',
  'plan-deck-amount.ts',
  'plan-deck-check-row.tsx',
  'plan-deck-chip.tsx',
  'plan-deck-food-hits.test.ts',
  'plan-deck-food-row.test.tsx',
  'plan-deck-food-row.tsx',
  'plan-deck-food-search.tsx',
  'plan-deck-meal-head.tsx',
  'plan-deck-option-edges.test.ts',
  'plan-deck-option-edges.ts',
  'plan-deck-option-foods.tsx',
  'plan-deck-option-links.tsx',
  'plan-deck-option-row.test.tsx',
  'plan-deck-option-row.tsx',
  'plan-deck-option-tabs.tsx',
  'plan-deck-reason-field.tsx',
  'plan-deck-reason-sheet.test.tsx',
  'plan-deck-reason-sheet.tsx',
  'plan-deck-reason.ts',
  'use-plan-deck-focus.ts',
  'use-plan-deck-food-search.ts',
  'use-plan-deck-option-tabs.test.ts',
  'use-plan-deck-option-tabs.ts',
  'use-plan-deck-reason-sheet.test.ts',
  'use-plan-deck-reason-sheet.ts',
  'use-plan-deck-reason.ts',
];
const strictRule = 'outerkit/no-unnamed-effect';

void test('strict Outerkit applies to Plan Deck food rows and reason without expanding to the change queue or option writer', async () => {
  const sibling = await eslint.calculateConfigForFile(`${folder}/plan-deck-changes.ts`);
  assert.equal(sibling.rules[strictRule], undefined);
  assert.notEqual(sibling.linterOptions.noInlineConfig, true);

  const model = await eslint.calculateConfigForFile(`${folder}/use-plan-deck-options.ts`);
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
