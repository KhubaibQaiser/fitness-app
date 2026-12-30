import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const workspace = 'packages/app';
const eslint = new ESLint({ cwd: path.resolve(import.meta.dirname, '../..', workspace) });
const folder = 'src/glass-deck';
const files = [
  'gd-dock/gd-dock-away-css.ts',
  'gd-dock/gd-dock-hold.test.ts',
  'gd-dock/gd-dock-hold.ts',
  'gd-dock/gd-dock-items.test.ts',
  'gd-dock/gd-dock-items.ts',
  'gd-dock/components/gd-dock-ring/gd-dock-ring.native.tsx',
  'gd-dock/components/gd-dock-ring/gd-dock-ring.tsx',
  'gd-shell/gd-shell-seat.test.ts',
  'gd-shell/gd-shell-seat.ts',
  'gd-shell/gd-shell.tsx',
  'gd-sidebar-key.test.ts',
  'gd-sidebar-key.ts',
  'gd-sidebar-moved.ts',
  'gd-sidebar-toggle/gd-sidebar-toggle-name.test.ts',
  'gd-sidebar-toggle/gd-sidebar-toggle-name.ts',
  'gd-sidebar-toggle/gd-sidebar-toggle.tsx',
  'gd-still.tsx',
  'gd-dock-badge/use-gd-dock-badge.test.ts',
  'gd-dock-badge/use-gd-dock-badge.ts',
  'gd-dock/use-gd-dock.ts',
  'gd-shell/use-gd-shell.ts',
  'use-gd-sidebar-compact.ts',
  'gd-sidebar-toggle/use-gd-sidebar-toggle.test.tsx',
  'gd-sidebar-toggle/use-gd-sidebar-toggle.ts',
  'use-gd-sidebar.native.ts',
  'use-gd-sidebar.ts',
];

const strictRule = 'outerkit/no-unnamed-effect';
const boundary = 'boundaries/dependencies';

void test('strict Outerkit covers Glass Deck navigation support without expanding to held dock renderers and native badge', async () => {
  const heldFiles = [
    'gd-dock/gd-dock.tsx',
    'gd-dock-badge/gd-dock-badge.tsx',
    'gd-enter-types.ts',
    'gd-dock-badge/use-gd-dock-badge.native.ts',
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
