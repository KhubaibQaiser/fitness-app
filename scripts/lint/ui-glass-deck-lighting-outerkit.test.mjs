import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const repo = path.resolve(import.meta.dirname, '../..');
const cwd = path.join(repo, 'packages/ui');
const eslint = new ESLint({ cwd });
const files = [
  'src/glass-deck/color-mix.ts',
  'src/glass-deck/kind-lights.test.ts',
  'src/glass-deck/kind-lights.ts',
  'src/glass-deck/sky-maths.test.ts',
  'src/glass-deck/sky-maths.ts',
];
const strictRules = ['@typescript-eslint/no-unsafe-type-assertion', 'outerkit/no-unnamed-effect'];
const sharedRules = ['boundaries/dependencies', 'no-restricted-globals', 'no-restricted-syntax'];

void test('strict Outerkit covers the five Glass Deck lighting files and preserves UI boundaries', async () => {
  const neighbor = await eslint.calculateConfigForFile('src/glass-deck/colors.ts');
  for (const file of [
    'src/glass-deck/colors.ts',
    'src/glass-deck/sky-web-css.ts',
    'src/glass-deck/color-mix.native.ts',
    'src/glass-deck/kind-lights-extra.ts',
    'src/glass-deck/sky-maths-extra.test.ts',
  ]) {
    const config = await eslint.calculateConfigForFile(file);
    for (const rule of strictRules) {
      assert.equal(config.rules[rule], undefined, `${file}: ${rule}`);
    }
    assert.notEqual(config.linterOptions.noInlineConfig, true, file);
  }

  for (const file of files) {
    const config = await eslint.calculateConfigForFile(file);
    for (const rule of strictRules) {
      assert.equal(config.rules[rule]?.[0], 2, `${file}: ${rule}`);
    }
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    for (const rule of sharedRules) {
      assert.equal(config.rules[rule]?.[0], 2, `${file}: ${rule}`);
      assert.deepEqual(config.rules[rule], neighbor.rules[rule], `${file}: ${rule}`);
    }
    assert.equal(config.settings['boundaries/root-path'], repo, file);
    for (const key of ['boundaries/include', 'boundaries/elements']) {
      assert.deepEqual(config.settings[key], neighbor.settings[key], `${file}: ${key}`);
    }
  }
});

void test('the five Glass Deck lighting files pass strict lint from the UI workspace', async () => {
  const reports = await eslint.lintFiles(files);
  assert.deepEqual(
    reports.map((report) => path.relative(cwd, report.filePath)).sort(),
    files.toSorted(),
  );
  for (const report of reports) {
    assert.deepEqual(report.messages, [], path.relative(cwd, report.filePath));
  }
});
