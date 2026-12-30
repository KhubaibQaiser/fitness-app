import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../packages/app');
const eslint = new ESLint({ cwd });
const folder = 'src/features/shell';
const strictRule = 'outerkit/no-unnamed-effect';
const boundary = 'boundaries/dependencies';
const groups = {
  'account recents storage': ['account-storage.ts', 'recent-clients.ts', 'account-storage.test.ts'],
  'login notice URLs': ['login-notice.ts', 'login-notice.test.ts'],
  'unsaved edit registration': [
    'task-close-button.tsx',
    'use-unsaved-edits.ts',
    'unsaved-edits.test.tsx',
  ],
};

for (const [group, names] of Object.entries(groups)) {
  void test(`Shell ${group} uses strict lint`, async () => {
    const siblingPath = `${folder}/old-screen-main.tsx`;
    assert.ok(existsSync(path.join(cwd, siblingPath)), siblingPath);
    const sibling = await eslint.calculateConfigForFile(siblingPath);
    assert.equal(sibling.rules[boundary]?.[0], 2, siblingPath);
    assert.equal(sibling.rules[strictRule], undefined, siblingPath);

    for (const name of names) {
      const file = `${folder}/${name}`;
      assert.ok(existsSync(path.join(cwd, file)), file);
      const config = await eslint.calculateConfigForFile(file);
      assert.equal(config.rules[strictRule]?.[0], 2, file);
      assert.equal(config.linterOptions.noInlineConfig, true, file);
      assert.deepEqual(config.rules[boundary], sibling.rules[boundary], file);
      assert.deepEqual(
        config.rules['no-restricted-syntax'],
        sibling.rules['no-restricted-syntax'],
        file,
      );
    }
  });
}
