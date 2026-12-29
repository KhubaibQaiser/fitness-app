import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const cwd = path.resolve(import.meta.dirname, '../../packages/ui');
const eslint = new ESLint({ cwd });
const files = ['focus-chain', 'key-press', 'keyboard-map'].flatMap((name) => [
  `src/components/${name}.ts`,
  `src/components/${name}.test.ts`,
]);
const strictRule = '@typescript-eslint/no-unsafe-type-assertion';
const preservedRules = ['boundaries/dependencies', 'no-restricted-syntax', 'no-restricted-globals'];

void test('strict Outerkit covers the six shared keyboard helper files by exact path', async () => {
  const neighbor = await eslint.calculateConfigForFile('src/components/use-focus-chain.tsx');
  assert.equal(neighbor.rules[strictRule], undefined);
  assert.notEqual(neighbor.linterOptions.noInlineConfig, true);
  for (const rule of preservedRules) {
    assert.equal(neighbor.rules[rule]?.[0], 2, rule);
  }

  for (const file of files) {
    const exactPath = `packages/ui/${file}`;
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
    for (const key of ['boundaries/root-path', 'boundaries/include', 'boundaries/elements']) {
      assert.deepEqual(config.settings[key], neighbor.settings[key], `${file} (${key})`);
    }
  }
});

void test('all six keyboard helper files pass strict lint from the UI workspace', async () => {
  const reports = await eslint.lintFiles(files);
  assert.deepEqual(
    reports.map((report) => path.relative(cwd, report.filePath)).sort(),
    files.toSorted(),
  );
  for (const report of reports) {
    assert.deepEqual(report.messages, [], path.relative(cwd, report.filePath));
  }
});
