import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import outerkit from 'eslint-config-outerkit';

const cwd = path.resolve(import.meta.dirname, '../..');
const file = 'packages/ui/src/motion/use-press-scale.native.ts';
const rule = 'react-hooks/immutability';
const eslint = new ESLint({
  cwd,
  overrideConfig: outerkit({ files: [file], tailwind: false }),
});

void test('native press scale updates the shared value through its public setter', async () => {
  const reports = await eslint.lintFiles([file]);
  assert.equal(reports.length, 1);
  const [report] = reports;
  assert.equal(report.fatalErrorCount, 0, file);
  const config = await eslint.calculateConfigForFile(file);
  assert.equal(config.rules[rule]?.[0], 2, file);
  assert.deepEqual(
    report.messages
      .filter(({ ruleId }) => ruleId === rule)
      .map(({ line, message }) => `${file}:${line} ${message}`),
    [],
  );
});
