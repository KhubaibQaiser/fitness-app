import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const workspace = 'packages/app';
const eslint = new ESLint({ cwd: path.resolve(import.meta.dirname, '../..', workspace) });
const folder = 'src/glass-deck';
const files = [
  'gd-segmented/components/gd-segment-count/gd-segment-count.native.tsx',
  'gd-segmented/components/gd-segment-count/gd-segment-count.tsx',
  'gd-segmented/components/gd-segment/gd-segment-names.test.ts',
  'gd-segmented/components/gd-segment/gd-segment-names.ts',
  'gd-segmented/components/gd-segmented-ring/gd-segmented-ring.native.tsx',
  'gd-segmented/components/gd-segmented-ring/gd-segmented-ring.tsx',
  'gd-segmented/gd-segmented-types.ts',
  'gd-segmented/gd-segmented.tsx',
  'gd-segmented/components/gd-thumb/gd-thumb-measure.ts',
  'gd-segmented/use-gd-segmented.test.ts',
];

const strictRule = 'outerkit/no-unnamed-effect';
const boundary = 'boundaries/dependencies';

void test('strict Outerkit covers segmented controls and thumb placement without expanding to held typography and scheduling hooks', async () => {
  const heldFiles = [
    'gd-segmented/components/gd-segment/gd-segment.tsx',
    'gd-segmented/components/gd-segment/use-gd-segment.ts',
    'gd-segmented/use-gd-segmented.ts',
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
