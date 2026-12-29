import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const workspace = 'packages/app';
const eslint = new ESLint({ cwd: path.resolve(import.meta.dirname, '../..', workspace) });
const folder = 'src/features/clients';
const files = [
  'clients-address.test.ts',
  'clients-address.ts',
  'clients-card-data.test.ts',
  'clients-card-data.ts',
  'clients-copy.test.ts',
  'clients-copy.ts',
  'clients-deck-route.test.ts',
  'clients-deck-route.ts',
  'clients-ids.ts',
  'clients-kept.test.ts',
  'clients-kept.ts',
  'clients-keys.test.ts',
  'clients-keys.ts',
  'clients-layout.test.ts',
  'clients-layout.ts',
  'clients-motion.test.ts',
  'clients-motion.ts',
  'clients-pages.test.ts',
  'clients-pages.ts',
  'clients-platform.native-parity.test.ts',
  'clients-platform.native.ts',
  'clients-platform.ts',
  'clients-scroll-store.ts',
  'clients-switch.test.ts',
  'clients-switch.ts',
  'use-clients-chip-counts.test.ts',
  'use-clients-chip-counts.ts',
  'use-clients-roster.test.ts',
  'use-clients-roster.ts',
];

const strictRule = 'outerkit/no-unnamed-effect';
const boundary = 'boundaries/dependencies';

void test('strict Outerkit covers Clients roster data and navigation helpers without expanding to held screens', async () => {
  const heldFiles = [
    'clients-native-list.ts',
    'use-clients-native-screen.native.ts',
    'use-clients-screen.ts',
    'use-clients-scrubber.ts',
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
