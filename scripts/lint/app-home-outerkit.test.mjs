import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const workspace = 'packages/app';
const eslint = new ESLint({ cwd: path.resolve(import.meta.dirname, '../..', workspace) });
const folder = 'src/features/home';
const files = [
  'home-screen.tsx',
  'index.tsx',
  'queue-focus.ts',
  'scope-choice.ts',
  'today-activity.tsx',
  'today-all-clear.tsx',
  'today-chips-skeleton.tsx',
  'today-chips.tsx',
  'today-empty-filter.tsx',
  'today-error.tsx',
  'today-first-run.tsx',
  'today-group-heading.tsx',
  'today-offline-banner.tsx',
  'today-queue-list.tsx',
  'today-queue.test.ts',
  'today-queue.ts',
  'today-rail-skeleton.tsx',
  'today-rail.tsx',
  'today-row.tsx',
  'today-scope-switch.tsx',
  'today-shortcuts.tsx',
  'today-skeleton-row.tsx',
  'today-skeleton-styles.ts',
  'today-skeleton.tsx',
  'today-top-line-skeleton.tsx',
  'today-top-line.tsx',
  'today-week.tsx',
  'use-lead-hand-off.ts',
  'use-skeleton-shape.ts',
  'use-today-screen.ts',
];

const strictRule = 'outerkit/no-unnamed-effect';
const boundary = 'boundaries/dependencies';

void test('strict Outerkit covers Home presentation and queue behavior without expanding to the native host-ref adapter', async () => {
  const sibling = await eslint.calculateConfigForFile(`${folder}/queue-focus.native.ts`);
  assert.equal(sibling.rules[boundary]?.[0], 2);
  assert.equal(sibling.rules[strictRule], undefined);
  assert.notEqual(sibling.linterOptions.noInlineConfig, true);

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
