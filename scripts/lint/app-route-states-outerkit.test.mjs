import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../packages/app');
const eslint = new ESLint({ cwd });
const files = [
  'src/components/route-error.tsx',
  'src/components/route-error.test.tsx',
  'src/components/route-fallback.tsx',
  'src/components/route-fallback.test.tsx',
];
const strictRule = '@typescript-eslint/no-unsafe-type-assertion';
const preservedRules = ['boundaries/dependencies', 'no-restricted-imports', 'no-restricted-syntax'];

void test('strict Outerkit is scoped to the route fallback and error components and their tests', async () => {
  const neighbor = await eslint.calculateConfigForFile('src/components/use-route-retry.ts');
  assert.equal(neighbor.rules[strictRule], undefined);
  assert.notEqual(neighbor.linterOptions.noInlineConfig, true);
  for (const rule of preservedRules) {
    assert.equal(neighbor.rules[rule]?.[0], 2, rule);
  }

  for (const file of files) {
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    for (const rule of preservedRules) {
      assert.deepEqual(config.rules[rule], neighbor.rules[rule], `${file} (${rule})`);
    }
  }

  const reports = await eslint.lintFiles(files);
  assert.equal(reports.length, files.length);
  for (const report of reports) {
    assert.deepEqual(report.messages, [], path.relative(cwd, report.filePath));
  }
});
