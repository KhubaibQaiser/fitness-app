import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../packages/ui');
const eslint = new ESLint({ cwd });
const folder = 'src/illustrations';
const rule = 'outerkit/no-barrel-index';

void test('strict Outerkit is scoped to the illustrations folder', async () => {
  const inside = await eslint.calculateConfigForFile(`${folder}/auth-hero.native.tsx`);
  const outside = await eslint.calculateConfigForFile('src/index.ts');

  assert.equal(inside.rules[rule]?.[0], 2);
  assert.equal(inside.linterOptions.noInlineConfig, true);
  assert.equal(outside.rules[rule], undefined);
  assert.notEqual(outside.linterOptions.noInlineConfig, true);
  for (const id of ['boundaries/dependencies', 'no-restricted-globals', 'no-restricted-syntax']) {
    assert.equal(inside.rules[id]?.[0], 2);
    assert.deepEqual(inside.rules[id], outside.rules[id]);
  }
});

void test('all illustrations files pass strict lint from the UI workspace', async () => {
  const reports = await eslint.lintFiles(folder);
  assert.ok(reports.some((report) => report.filePath.endsWith('/auth-hero.tsx')));
  assert.ok(reports.some((report) => report.filePath.endsWith('/auth-hero.native.tsx')));
  for (const report of reports) {
    assert.deepEqual(report.messages, [], path.relative(cwd, report.filePath));
  }
});
