import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import outerkit from 'eslint-config-outerkit';

const cwd = path.resolve(import.meta.dirname, '../..');
const files = ['use-theme-preference.ts', 'use-theme-preference.native.ts'].map(
  (name) => `packages/platform/src/theme-mode-hooks/${name}`,
);
const rule = 'outerkit/no-unnamed-effect';
const eslint = new ESLint({ cwd, overrideConfig: outerkit({ files, tailwind: false }) });

void test('web and native theme preference hooks name their effects', async () => {
  const reports = await eslint.lintFiles(files);
  const violations = [];
  assert.equal(reports.length, files.length);
  for (const report of reports) {
    const filename = path.relative(cwd, report.filePath);
    assert.equal(report.fatalErrorCount, 0, filename);
    const config = await eslint.calculateConfigForFile(report.filePath);
    assert.equal(config.rules[rule]?.[0], 2);
    for (const { ruleId, line } of report.messages) {
      if (ruleId === rule) violations.push(`${filename}:${line}`);
    }
  }
  assert.deepEqual(violations, []);
});
