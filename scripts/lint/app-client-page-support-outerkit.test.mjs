import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const workspace = 'packages/app';
const eslint = new ESLint({ cwd: path.resolve(import.meta.dirname, '../..', workspace) });
const folder = 'src/features/client-page';
const files = [
  'client-page-age-edit.tsx',
  'client-page-plan-main.tsx',
  'client-page-plan-side.test.tsx',
  'client-page-plan-side.tsx',
  'client-page-plan-skeleton.tsx',
  'client-page-plan.ts',
  'client-page-progress-fixture.ts',
  'client-page-progress.test.ts',
  'client-page-record-row.tsx',
  'client-page-record-well.tsx',
  'client-page-record.test.ts',
  'client-page-record.ts',
  'client-page-roll.tsx',
  'client-page-section-leave.ts',
  'client-page-section.ts',
  'client-page-sections.test.ts',
  'client-page-steps.tsx',
  'client-page-view.ts',
  'client-page-web-css.test.ts',
  'client-page-web-css.ts',
  'use-client-page-roll.ts',
];

const strictRule = 'outerkit/no-unnamed-effect';
const boundary = 'boundaries/dependencies';

void test('strict Outerkit covers Client Page presentation and data helpers without expanding to protected notes', async () => {
  const heldFiles = [
    'client-page-note-kept.ts',
    'client-page-note-sheet.tsx',
    'client-page-note.ts',
    'use-client-page-note-sheet.test.ts',
    'use-client-page-note-sheet.ts',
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
