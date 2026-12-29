import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import outerkit from 'eslint-config-outerkit';

const cwd = path.resolve(import.meta.dirname, '../..');
const files = ['use-toast-item.ts', 'use-toast-time.native.ts'].map(
  (name) => `packages/ui/src/components/toast/${name}`,
);
const rule = 'outerkit/no-unnamed-effect';
const eslint = new ESLint({ cwd, overrideConfig: outerkit({ files, tailwind: false }) });

void test('shared toast hooks name their effect callbacks', async () => {
  const reports = await eslint.lintFiles(files);
  const violations = [];
  assert.equal(reports.length, files.length);
  for (const report of reports) {
    const filename = path.relative(cwd, report.filePath);
    assert.equal(report.fatalErrorCount, 0, filename);
    const config = await eslint.calculateConfigForFile(report.filePath);
    assert.equal(config.rules[rule]?.[0], 2, filename);
    for (const { ruleId, line, column } of report.messages) {
      const position = `${line}:${column}`;
      if (ruleId === rule) {
        violations.push(`${filename}:${position}`);
      }
    }
  }
  assert.deepEqual(violations, []);
});
