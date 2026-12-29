import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import outerkit from 'eslint-config-outerkit';

const cwd = path.resolve(import.meta.dirname, '../..');
const file = 'apps/mobile/src/navigation-theme/__tests__/navigation-theme.test.tsx';
const rules = ['react-hooks/globals', '@typescript-eslint/no-unsafe-type-assertion'];
const eslint = new ESLint({ cwd, overrideConfig: outerkit({ files: [file], tailwind: false }) });

void test('the navigation theme test keeps render pure and checks parsed data', async () => {
  const config = await eslint.calculateConfigForFile(file);
  for (const rule of rules) {
    assert.equal(config.rules[rule]?.[0], 2, rule);
  }

  const reports = await eslint.lintFiles([file]);
  assert.equal(reports.length, 1);
  const [report] = reports;
  assert.equal(report.fatalErrorCount, 0);
  assert.deepEqual(
    report.messages
      .filter(({ ruleId }) => rules.includes(ruleId))
      .map(({ ruleId, line }) => `${file}:${line} ${ruleId}`),
    [],
  );
});
