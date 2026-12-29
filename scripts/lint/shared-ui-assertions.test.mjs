import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import outerkit from 'eslint-config-outerkit';

const cwd = path.resolve(import.meta.dirname, '../..');
const files = [
  'components/row-styles.tsx',
  'components/signature-pad/use-signature-canvas.ts',
  'motion/frame-rate.test.ts',
  'motion/list-row-motion.test.ts',
  'motion/rolling-number-rtl.test.ts',
].map((name) => `packages/ui/src/${name}`);
const rule = '@typescript-eslint/no-unsafe-type-assertion';
const eslint = new ESLint({ cwd, overrideConfig: outerkit({ files, tailwind: false }) });

void test('shared UI components and audited motion tests use safe types', async () => {
  const reports = await eslint.lintFiles(files);
  assert.equal(reports.length, files.length);
  const violations = [];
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
