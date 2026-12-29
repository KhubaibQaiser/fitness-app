import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import outerkit from 'eslint-config-outerkit';

const cwd = path.resolve(import.meta.dirname, '../..');
const files = [
  'use-presence.ts',
  'use-highlight-wash.native.ts',
  'use-rolling-column.native.ts',
].map((name) => `packages/ui/src/motion/${name}`);
const rule = 'outerkit/no-unnamed-effect';
const eslint = new ESLint({
  cwd,
  overrideConfigFile: true,
  overrideConfig: outerkit({ files, tailwind: false }),
  ruleFilter: ({ ruleId }) => ruleId === rule,
});

void test('presence, highlight wash, and rolling column name their effect callbacks', async () => {
  const reports = await eslint.lintFiles(files);
  const violations = [];
  assert.equal(reports.length, files.length);
  for (const report of reports) {
    const filename = path.relative(cwd, report.filePath);
    assert.equal(report.fatalErrorCount, 0, filename);
    const config = await eslint.calculateConfigForFile(report.filePath);
    assert.equal(config.rules[rule]?.[0], 2, filename);
    for (const { ruleId, line, column } of report.messages) {
      if (ruleId === rule) violations.push(`${filename}:${line}:${column}`);
    }
  }
  assert.deepEqual(violations, []);
});
