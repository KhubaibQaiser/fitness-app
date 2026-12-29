import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const workspace = 'packages/app';
const eslint = new ESLint({ cwd: path.resolve(import.meta.dirname, '../..', workspace) });
const folder = 'src/features/plan-deck';
const files = [
  'plan-deck-build-failed.tsx',
  'plan-deck-building.test.tsx',
  'plan-deck-building.tsx',
  'plan-deck-loading.test.tsx',
  'plan-deck-loading.tsx',
  'plan-deck-menu.test.tsx',
  'plan-deck-menu.tsx',
  'plan-deck-not-saved.tsx',
  'plan-deck-note.tsx',
  'plan-deck-skeleton-meals.tsx',
  'plan-deck-skeleton.test.tsx',
  'plan-deck-skeleton.tsx',
  'plan-deck-stage-line.tsx',
  'plan-deck-stamp.tsx',
  'plan-deck-strip.tsx',
  'use-plan-deck-menu.test.ts',
  'use-plan-deck-menu.ts',
];
const strictRule = 'outerkit/no-unnamed-effect';

void test('strict Outerkit applies to Plan Deck frame without expanding to editing or the screen hook', async () => {
  const sibling = await eslint.calculateConfigForFile(`${folder}/plan-deck-changes.ts`);
  assert.equal(sibling.rules[strictRule], undefined);
  assert.notEqual(sibling.linterOptions.noInlineConfig, true);

  const model = await eslint.calculateConfigForFile(`${folder}/use-plan-deck.ts`);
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
