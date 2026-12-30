import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const workspace = 'packages/app';
const eslint = new ESLint({ cwd: path.resolve(import.meta.dirname, '../..', workspace) });
const folder = 'src/glass-deck';
const files = [
  'gd-scrub-bubble.tsx',
  'gd-scrubber-types.ts',
  'gd-scrubber.native.tsx',
  'gd-scrubber.tsx',
  'gd-search-clear.native.tsx',
  'gd-search-key.tsx',
  'gd-search-plate-types.ts',
  'gd-search-plate.native.test.ts',
  'gd-search-plate.native.tsx',
  'gd-search-plate.tsx',
  'gd-search-well.native.tsx',
  'gd-web-style.ts',
  'use-gd-list-window.test.ts',
  'use-gd-list-window.ts',
  'use-gd-scrub-pan.native.test.ts',
  'use-gd-scrub-pan.native.ts',
  'use-gd-scrub-pointer.test.ts',
  'use-gd-scrub-pointer.ts',
  'use-gd-scrubber-look.ts',
  'use-gd-scrubber-motion.native.ts',
  'use-gd-scrubber.test.ts',
  'use-gd-scrubber.ts',
  'use-gd-search-clear.native.ts',
  'use-gd-search-plate.test.ts',
  'use-gd-search-plate.ts',
  'use-gd-search-well.test.ts',
  'use-gd-search-well.ts',
];

const strictRule = 'outerkit/no-unnamed-effect';
const boundary = 'boundaries/dependencies';

void test('strict Outerkit covers Glass Deck roster controls without expanding to held screen scroll and web input', async () => {
  const heldFiles = [
    'gd-screen-scroll.tsx',
    'gd-screen-scroll.native.tsx',
    'use-gd-screen-scroll.native.ts',
    'gd-search-well.tsx',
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
