import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const workspace = 'packages/app';
const eslint = new ESLint({ cwd: path.resolve(import.meta.dirname, '../..', workspace) });
const folder = 'src/features/intake-deck';
const files = [
  'components/intake-banners.tsx',
  'components/intake-close-dialog/intake-close-dialog.test.tsx',
  'components/intake-close-dialog/intake-close-dialog.tsx',
  'components/intake-create-failed.tsx',
  'intake-create.test.ts',
  'intake-create.ts',
  'intake-deck.test.tsx',
  'intake-deck.tsx',
  'intake-draft-data.test.ts',
  'intake-draft-data.ts',
  'intake-failed-saves.ts',
  'components/intake-food-sheet.tsx',
  'components/intake-head.tsx',
  'intake-new-asked.ts',
  'components/intake-resumed-note.tsx',
  'intake-save-options.test.ts',
  'intake-save-options.ts',
  'components/intake-save-state/intake-save-state.test.tsx',
  'components/intake-save-state/intake-save-state.tsx',
  'components/intake-signature/intake-signature.test.tsx',
  'components/intake-signature/intake-signature.tsx',
  'intake-values.ts',
  'intake-web-css.test.ts',
  'intake-web-css.ts',
  'components/intake-working-line.tsx',
  'components/intake-working-pane.tsx',
  'intake-working.test.ts',
  'intake-working.ts',
  'use-intake-banner-height.ts',
  'use-intake-close-dialog.ts',
  'use-intake-food-sheet.ts',
  'use-intake-signature.ts',
  'use-intake-stops.ts',
];

const strictRule = 'outerkit/no-unnamed-effect';
const boundary = 'boundaries/dependencies';

void test('strict Outerkit covers Intake form support without expanding to deferred lifecycle hooks', async () => {
  const heldFiles = [
    'use-intake-create.ts',
    'use-intake-leave.ts',
    'use-intake-save.ts',
    'use-intake-screen.ts',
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
