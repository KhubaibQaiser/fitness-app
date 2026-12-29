import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../packages/app');
const eslint = new ESLint({ cwd });
const drafts = 'src/features/intake-deck/intake-drafts';
const rule = 'outerkit/no-unnamed-effect';

void test('strict Outerkit applies only to intake drafts within the intake feature', async () => {
  const sibling = await eslint.calculateConfigForFile(
    'src/features/intake-deck/use-intake-screen.ts',
  );
  assert.equal(sibling.rules[rule], undefined);
  assert.notEqual(sibling.linterOptions.noInlineConfig, true);

  for (const name of [
    'intake-draft-row.tsx',
    'intake-drafts-css.ts',
    'intake-drafts-sheet.tsx',
    'use-intake-drafts-sheet.ts',
  ]) {
    const config = await eslint.calculateConfigForFile(`${drafts}/${name}`);
    assert.equal(config.rules[rule]?.[0], 2, name);
    assert.equal(config.linterOptions.noInlineConfig, true, name);
    for (const id of ['boundaries/dependencies', 'no-restricted-imports', 'no-restricted-syntax']) {
      assert.equal(config.rules[id]?.[0], 2, name);
      assert.deepEqual(config.rules[id], sibling.rules[id], name);
    }
  }
});

void test('all intake drafts files pass strict lint under the app workspace config', async () => {
  const reports = await eslint.lintFiles(drafts);
  assert.ok(reports.length >= 4);
  for (const report of reports) {
    assert.deepEqual(report.messages, [], path.relative(cwd, report.filePath));
  }
});
