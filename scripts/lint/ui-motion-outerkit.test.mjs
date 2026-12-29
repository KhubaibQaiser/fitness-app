import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../packages/ui');
const eslint = new ESLint({ cwd });
const folder = 'src/motion';

void test('strict Outerkit is scoped to the motion folder', async () => {
  const inside = await eslint.calculateConfigForFile(`${folder}/use-draw-path.native.ts`);
  const outside = await eslint.calculateConfigForFile('src/tokens/contrast.ts');
  const outerkitRule = 'outerkit/no-unnamed-effect';

  assert.equal(inside.rules[outerkitRule]?.[0], 2);
  assert.equal(inside.rules['react-hooks/exhaustive-deps']?.[0], 2);
  assert.equal(inside.linterOptions.noInlineConfig, true);
  assert.equal(outside.rules[outerkitRule], undefined);
  assert.notEqual(outside.linterOptions.noInlineConfig, true);
  for (const rule of ['boundaries/dependencies', 'no-restricted-globals', 'no-restricted-syntax']) {
    assert.equal(inside.rules[rule]?.[0], 2);
    assert.deepEqual(inside.rules[rule], outside.rules[rule]);
  }
});

void test('all motion files pass strict lint from the UI workspace', async () => {
  const reports = await eslint.lintFiles(folder);
  assert.ok(reports.length > 0);
  for (const report of reports) {
    assert.deepEqual(report.messages, [], path.relative(cwd, report.filePath));
  }
});
