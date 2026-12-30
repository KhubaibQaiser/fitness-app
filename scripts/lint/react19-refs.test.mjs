import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import outerkit from 'eslint-config-outerkit';

const cwd = path.resolve(import.meta.dirname, '../..');
const files = [
  'date-field/date-field-trigger.tsx',
  'form-field/form-field.tsx',
  'signature-pad/components/signature-frame.tsx',
  'signature-pad/signature-pad.tsx',
  'signature-pad/signature-pad.native.tsx',
].map((name) => `packages/ui/src/components/${name}`);
const rule = '@eslint-react/no-forward-ref';
const eslint = new ESLint({ cwd, overrideConfig: outerkit({ files, tailwind: false }) });

void test('the migrated shared components use React 19 ref props', async () => {
  const reports = await eslint.lintFiles(files);
  assert.equal(reports.length, files.length);
  for (const report of reports) {
    assert.equal(report.fatalErrorCount, 0, path.relative(cwd, report.filePath));
    const config = await eslint.calculateConfigForFile(report.filePath);
    assert.equal(config.rules[rule]?.[0], 2);
    assert.deepEqual(
      report.messages.filter(({ ruleId }) => ruleId === rule),
      [],
      path.relative(cwd, report.filePath),
    );
  }
});
