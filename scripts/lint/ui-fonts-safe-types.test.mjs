import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import outerkit from 'eslint-config-outerkit';

const cwd = path.resolve(import.meta.dirname, '../..');
const file = 'packages/ui/src/fonts/type-scale.test.ts';
const rule = '@typescript-eslint/no-unsafe-type-assertion';
const eslint = new ESLint({
  cwd,
  overrideConfig: outerkit({ files: [file], tailwind: false }),
});

void test('the type scale test does not assert unchecked token types', async () => {
  const reports = await eslint.lintFiles([file]);
  assert.equal(reports.length, 1);
  assert.equal(reports[0].fatalErrorCount, 0);
  const config = await eslint.calculateConfigForFile(file);
  assert.equal(config.rules[rule]?.[0], 2);
  assert.deepEqual(
    reports[0].messages
      .filter(({ ruleId }) => ruleId === rule)
      .map(({ line, message }) => `${file}:${line} ${message}`),
    [],
  );
});
