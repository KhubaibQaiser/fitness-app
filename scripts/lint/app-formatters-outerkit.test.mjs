import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const repo = path.resolve(import.meta.dirname, '../..');
const cwd = path.join(repo, 'packages/app');
const eslint = new ESLint({ cwd });
const files = ['dates', 'pace', 'status'].flatMap((name) => [
  `src/lib/format/${name}.ts`,
  `src/lib/format/${name}.test.ts`,
]);
const strictRule = '@typescript-eslint/no-unsafe-type-assertion';
const boundaryRule = 'boundaries/dependencies';

void test('strict Outerkit covers the six date, pace, and status formatter files', async () => {
  const neighbor = await eslint.calculateConfigForFile('src/lib/format/units.ts');
  assert.equal(neighbor.rules[strictRule], undefined);
  assert.notEqual(neighbor.linterOptions.noInlineConfig, true);
  assert.equal(neighbor.rules[boundaryRule]?.[0], 2);

  for (const file of files) {
    const exactPath = `packages/app/${file}`;
    assert.ok(
      rootConfig.some(
        (config) => config.files?.flat().includes(exactPath) && config.rules?.[strictRule],
      ),
      exactPath,
    );
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    assert.deepEqual(config.rules[boundaryRule], neighbor.rules[boundaryRule], file);
    assert.equal(config.settings['boundaries/root-path'], repo, file);
    for (const key of ['boundaries/include', 'boundaries/elements']) {
      assert.deepEqual(config.settings[key], neighbor.settings[key], file);
    }
  }
});

void test('all six formatter files pass strict lint from the app workspace', async () => {
  const reports = await eslint.lintFiles(files);
  assert.deepEqual(
    reports.map((report) => path.relative(cwd, report.filePath)).sort(),
    files.toSorted(),
  );
  for (const report of reports) {
    assert.deepEqual(report.messages, [], path.relative(cwd, report.filePath));
  }
});
