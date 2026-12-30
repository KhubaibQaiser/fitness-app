import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const workspace = 'packages/app';
const eslint = new ESLint({ cwd: path.resolve(import.meta.dirname, '../..', workspace) });
const folder = 'src/features/inbox';
const files = [
  'inbox-address.ts',
  'inbox-copy.test.ts',
  'inbox-copy.ts',
  'components/inbox-end.tsx',
  'components/inbox-group-label.tsx',
  'components/inbox-head.tsx',
  'inbox-keys.test.ts',
  'inbox-keys.ts',
  'inbox-layout.test.ts',
  'inbox-layout.ts',
  'components/inbox-lens.tsx',
  'components/inbox-mark-all.tsx',
  'components/inbox-mark.tsx',
  'inbox-motion.test.ts',
  'components/inbox-note.tsx',
  'components/inbox-plate.tsx',
  'components/inbox-row/components/inbox-row-content.tsx',
  'inbox-screen-browser.tsx',
  'inbox-screen.tsx',
  'components/inbox-waiting-row.tsx',
  'inbox-web-css.ts',
  'use-inbox-keys.test.tsx',
  'use-inbox-keys.ts',
  'use-inbox-lens.ts',
  'use-inbox-row.ts',
  'use-inbox-swipe.ts',
];

const strictRule = 'outerkit/no-unnamed-effect';
const boundary = 'boundaries/dependencies';

void test('strict Outerkit covers Inbox web presentation and controls without expanding to held reader and motion paths', async () => {
  const heldFiles = [
    'components/inbox-column.tsx',
    'components/inbox-row/inbox-row.tsx',
    'inbox-type.ts',
    'use-inbox-motion.ts',
    'use-inbox-screen.ts',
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
