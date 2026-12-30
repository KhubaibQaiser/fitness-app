import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const workspace = 'packages/app';
const eslint = new ESLint({ cwd: path.resolve(import.meta.dirname, '../..', workspace) });
const folder = 'src/glass-deck';
const files = [
  'gd-scrubber/components/gd-scrub-bubble.tsx',
  'gd-scrubber/gd-scrubber-types.ts',
  'gd-scrubber/gd-scrubber.native.tsx',
  'gd-scrubber/gd-scrubber.tsx',
  'gd-search-well/components/gd-search-clear/gd-search-clear.native.tsx',
  'gd-search-well/components/gd-search-key.tsx',
  'gd-search-plate/gd-search-plate-types.ts',
  'gd-search-plate/gd-search-plate.native.test.ts',
  'gd-search-plate/gd-search-plate.native.tsx',
  'gd-search-plate/gd-search-plate.tsx',
  'gd-search-well/gd-search-well.native.tsx',
  'gd-web-style.ts',
  'use-gd-list-window.test.ts',
  'use-gd-list-window.ts',
  'gd-scrubber/use-gd-scrub-pan.native.test.ts',
  'gd-scrubber/use-gd-scrub-pan.native.ts',
  'gd-scrubber/use-gd-scrub-pointer.test.ts',
  'gd-scrubber/use-gd-scrub-pointer.ts',
  'gd-scrubber/use-gd-scrubber-look.ts',
  'gd-scrubber/use-gd-scrubber-motion.native.ts',
  'gd-scrubber/use-gd-scrubber.test.ts',
  'gd-scrubber/use-gd-scrubber.ts',
  'gd-search-well/components/gd-search-clear/use-gd-search-clear.native.ts',
  'gd-search-plate/use-gd-search-plate.test.ts',
  'gd-search-plate/use-gd-search-plate.ts',
  'gd-search-well/use-gd-search-well.test.ts',
  'gd-search-well/use-gd-search-well.ts',
];

const strictRule = 'outerkit/no-unnamed-effect';
const boundary = 'boundaries/dependencies';

void test('strict Outerkit covers Glass Deck roster controls without expanding to held screen scroll and web input', async () => {
  const heldFiles = [
    'gd-screen-scroll/gd-screen-scroll.tsx',
    'gd-screen-scroll/gd-screen-scroll.native.tsx',
    'gd-screen-scroll/use-gd-screen-scroll.native.ts',
    'gd-search-well/gd-search-well.tsx',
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
