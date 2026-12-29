import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const workspace = 'packages/app';
const eslint = new ESLint({ cwd: path.resolve(import.meta.dirname, '../..', workspace) });
const folder = 'src/features/check-in-deck';
const files = [
  'check-in-address.test.ts',
  'check-in-address.ts',
  'check-in-chart.test.ts',
  'check-in-chart.ts',
  'check-in-confirm-words.test.ts',
  'check-in-confirm-words.ts',
  'check-in-context.test.ts',
  'check-in-context.ts',
  'check-in-entered-rows.ts',
  'check-in-entered.tsx',
  'check-in-finished-skeleton.tsx',
  'check-in-finished.tsx',
  'check-in-glyph.tsx',
  'check-in-message.tsx',
  'check-in-outcomes.test.ts',
  'check-in-outcomes.ts',
  'check-in-plate-row.tsx',
  'check-in-plate.tsx',
  'check-in-saved-loading.tsx',
  'check-in-state.tsx',
  'check-in-summary.test.tsx',
  'check-in-summary.tsx',
  'check-in-verdict.test.ts',
  'check-in-verdict.ts',
  'use-check-in-message.ts',
  'use-check-in-verdict-heading.test.tsx',
  'use-check-in-verdict-heading.ts',
  'weight-progress-words.ts',
];
const strictRule = 'outerkit/no-unnamed-effect';

void test('strict Outerkit applies to Check-In results without expanding to the protected failed-save paths', async () => {
  const protectedFiles = [
    'check-in-bar.tsx',
    'check-in-failed-save.ts',
    'check-in-head.tsx',
    'check-in-web-css.ts',
    'check-in-who.tsx',
    'use-check-in-form.ts',
    'use-check-in-screen.test.ts',
    'use-check-in-screen.ts',
  ];
  const sibling = await eslint.calculateConfigForFile(`${folder}/check-in-bar.tsx`);
  for (const file of protectedFiles) {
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
