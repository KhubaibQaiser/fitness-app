import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const workspace = 'packages/app';
const eslint = new ESLint({ cwd: path.resolve(import.meta.dirname, '../..', workspace) });
const folder = 'src/features/today-deck';
const files = [
  'components/today-handoff-face.tsx',
  'today-handoff-motion.test.ts',
  'components/today-stage/today-stage.tsx',
  'use-hero-veil.ts',
  'use-ring-flight.native.ts',
  'use-ring-flight.ts',
  'use-today-handoff-face.ts',
  'use-today-handoff.ts',
];

const strictRule = 'outerkit/no-unnamed-effect';
const boundary = 'boundaries/dependencies';

void test('strict Outerkit covers Today stage and handoff motion without expanding to held layout and screen paths', async () => {
  const heldFiles = [
    'today-deck-layout.ts',
    'components/today-phone/today-phone.tsx',
    'use-today-screen.ts',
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
