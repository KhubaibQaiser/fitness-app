import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

const root = path.resolve(import.meta.dirname, '../..');
const ui = 'packages/ui/src';
const features = 'packages/app/src/features';

void test('shared component families keep platform implementations and support files together', () => {
  const families = [
    [
      `${ui}/glass-deck/gd-tooltip`,
      ['gd-tooltip.tsx', 'gd-tooltip.native.tsx', 'gd-tooltip-props.ts'],
    ],
    [`${ui}/glass-deck/sky`, ['sky.tsx', 'sky.native.tsx', 'components/sky-pool.native.tsx']],
    [
      `${ui}/components/date-field`,
      ['date-field.tsx', 'date-field.native.tsx', 'use-date-field.ts'],
    ],
  ];

  for (const [folder, files] of families) {
    for (const file of files) {
      const component = path.join(folder, file);
      assert.ok(existsSync(path.join(root, component)), component);
    }
  }
});

void test('named screen entry points own their presentation in components folders', () => {
  const screens = [
    ['account', 'account-screen.tsx', 'account-about-well/account-about-well.tsx'],
    ['check-in-deck', 'check-in-screen.tsx', 'check-in-form-body.tsx'],
    ['client-page', 'client-page-screen.tsx', 'client-page-details.tsx'],
    ['plan-deck', 'plan-deck-screen.tsx', 'plan-deck-meal/plan-deck-meal.tsx'],
  ];

  for (const [folder, screen, part] of screens) {
    const feature = path.join(root, features, folder);
    assert.ok(existsSync(path.join(feature, screen)), screen);
    assert.ok(existsSync(path.join(feature, 'components', part)), part);
    assert.equal(existsSync(path.join(feature, path.basename(part))), false, part);
  }
});
