import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import outerkit from 'eslint-config-outerkit';

const cwd = path.resolve(import.meta.dirname, '../..');
const files = ['index.ts', 'type-scale.ts', 'type-scale.test.ts'].map(
  (name) => `packages/ui/src/fonts/${name}`,
);
const rule = '@typescript-eslint/no-unsafe-type-assertion';
const eslint = new ESLint({
  cwd,
  overrideConfig: outerkit({ files, tailwind: false }),
});

void test('the font role registry, font tokens and token test use safe types', async () => {
  const reports = await eslint.lintFiles(files);
  assert.equal(reports.length, files.length);
  const violations = [];
  for (const report of reports) {
    const filename = path.relative(cwd, report.filePath);
    assert.equal(report.fatalErrorCount, 0, filename);
    const config = await eslint.calculateConfigForFile(report.filePath);
    assert.equal(config.rules[rule]?.[0], 2, filename);
    for (const { ruleId, line, message } of report.messages) {
      if (ruleId === rule) violations.push(`${filename}:${line} ${message}`);
    }
  }
  assert.deepEqual(violations, []);
});

void test('the UI workspace applies strict lint to fonts and preserves its boundaries', async () => {
  const workspace = new ESLint({ cwd: path.join(cwd, 'packages/ui') });
  const neighbor = await workspace.calculateConfigForFile('src/config-v4-values.ts');
  assert.notEqual(neighbor.linterOptions.noInlineConfig, true);
  assert.equal(neighbor.rules[rule], undefined);
  assert.equal(neighbor.rules['boundaries/dependencies']?.[0], 2);

  const reports = await workspace.lintFiles(['src/fonts/**/*.{ts,tsx}']);
  assert.ok(reports.some(({ filePath }) => path.relative(cwd, filePath) === files[0]));
  for (const report of reports) {
    const filename = path.relative(cwd, report.filePath);
    const config = await workspace.calculateConfigForFile(report.filePath);
    assert.equal(config.rules[rule]?.[0], 2, filename);
    assert.equal(config.linterOptions.noInlineConfig, true, filename);
    assert.deepEqual(
      config.rules['boundaries/dependencies'],
      neighbor.rules['boundaries/dependencies'],
    );
    assert.deepEqual(report.messages, [], filename);
  }
});
