import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../packages/ui');
const eslint = new ESLint({ cwd });
const folder = 'src/theme';
const rule = 'outerkit/no-unnamed-effect';

void test('strict Outerkit is scoped to the theme folder', async () => {
  const inside = await eslint.calculateConfigForFile(`${folder}/theme-style-flush.tsx`);
  const outside = await eslint.calculateConfigForFile('src/tokens/contrast.ts');

  assert.equal(inside.rules[rule]?.[0], 2);
  assert.equal(inside.linterOptions.noInlineConfig, true);
  assert.equal(outside.rules[rule], undefined);
  assert.notEqual(outside.linterOptions.noInlineConfig, true);
  for (const id of ['boundaries/dependencies', 'no-restricted-globals', 'no-restricted-syntax']) {
    assert.equal(inside.rules[id]?.[0], 2);
    assert.deepEqual(inside.rules[id], outside.rules[id]);
  }
});

void test('all theme files pass strict lint from the UI workspace', async () => {
  const reports = await eslint.lintFiles(folder);
  assert.ok(reports.length >= 5);
  for (const report of reports) {
    assert.deepEqual(report.messages, [], path.relative(cwd, report.filePath));
  }
});
