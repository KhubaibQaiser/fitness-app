import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const workspace = 'packages/app';
const eslint = new ESLint({ cwd: path.resolve(import.meta.dirname, '../..', workspace) });
const folder = 'src/features/tools-deck';
const files = [
  'tools-activity-well.tsx',
  'tools-bmi-scale.tsx',
  'tools-body-well.tsx',
  'tools-field.tsx',
  'tools-fields.test.ts',
  'tools-fields.ts',
  'tools-group-line.tsx',
  'tools-guides.tsx',
  'tools-head.tsx',
  'tools-hero-bmi.tsx',
  'tools-hero-macros.tsx',
  'tools-hero-tdee.tsx',
  'tools-macro-wells.tsx',
  'tools-pane-shadow.test.ts',
  'tools-pane.test.ts',
  'tools-pane.ts',
  'tools-results.test.ts',
  'tools-results.ts',
  'tools-units-line.tsx',
  'tools-web-css.ts',
  'tools-working.tsx',
  'use-tools-deck.ts',
  'use-tools-guides.ts',
  'use-tools-motion.test.tsx',
  'use-tools-motion.ts',
  'use-tools-screen.test.ts',
  'use-tools-screen.ts',
];

const strictRule = 'outerkit/no-unnamed-effect';
const boundary = 'boundaries/dependencies';

void test('strict Outerkit covers Tools Deck calculator support without expanding to deferred screen adapters', async () => {
  const heldFiles = ['tools-screen.tsx', 'tools-inputs-pane.tsx', 'tools-results-pane.tsx'];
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
