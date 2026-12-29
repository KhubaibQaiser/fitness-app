import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const repo = path.resolve(import.meta.dirname, '../..');
const cwd = path.join(repo, 'packages/app');
const eslint = new ESLint({ cwd });
const files = [
  'src/components/client-only.test.tsx',
  'src/components/client-only.tsx',
  'src/components/use-in-browser.ts',
];
const strictRule = '@typescript-eslint/no-unsafe-type-assertion';
const preservedRules = [
  'boundaries/dependencies',
  'no-restricted-globals',
  'no-restricted-imports',
  'no-restricted-syntax',
];

void test('strict Outerkit covers the hydration gate, its test, and the browser hook', async () => {
  const neighbor = await eslint.calculateConfigForFile('src/components/use-route-retry.ts');
  assert.equal(neighbor.rules[strictRule], undefined);
  assert.notEqual(neighbor.linterOptions.noInlineConfig, true);
  for (const rule of preservedRules) {
    assert.equal(neighbor.rules[rule]?.[0], 2, rule);
  }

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
    for (const rule of preservedRules) {
      assert.deepEqual(config.rules[rule], neighbor.rules[rule], `${file} (${rule})`);
    }
    assert.equal(config.settings['boundaries/root-path'], repo, file);
    for (const key of ['boundaries/include', 'boundaries/elements']) {
      assert.deepEqual(config.settings[key], neighbor.settings[key], file);
    }
  }

  const reports = await eslint.lintFiles(files);
  assert.deepEqual(
    reports.map((report) => path.relative(cwd, report.filePath)).sort(),
    files.toSorted(),
  );
  for (const report of reports) {
    assert.deepEqual(report.messages, [], path.relative(cwd, report.filePath));
  }
});
