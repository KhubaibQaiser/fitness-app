import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../packages/app');
const eslint = new ESLint({ cwd });
const folder = 'src/features/meal-composition';
const file = `${folder}/index.tsx`;
const rule = '@typescript-eslint/no-unsafe-type-assertion';

void test('strict Outerkit is scoped to meal composition and keeps app boundary rules', async () => {
  const config = await eslint.calculateConfigForFile(file);
  const neighbor = await eslint.calculateConfigForFile('src/features/tools/tools-guide-links.ts');

  assert.equal(config.rules[rule]?.[0], 2);
  assert.equal(config.linterOptions.noInlineConfig, true);
  assert.notEqual(neighbor.linterOptions.noInlineConfig, true);
  assert.equal(config.rules['boundaries/dependencies']?.[0], 2);
  assert.deepEqual(
    config.rules['boundaries/dependencies'],
    neighbor.rules['boundaries/dependencies'],
  );
  for (const key of ['boundaries/root-path', 'boundaries/include', 'boundaries/elements']) {
    assert.deepEqual(config.settings[key], neighbor.settings[key]);
  }
});

void test('meal composition passes strict lint under the app workspace config', async () => {
  const reports = await eslint.lintFiles([`${folder}/**/*.{ts,tsx}`]);
  assert.ok(reports.some(({ filePath }) => path.relative(cwd, filePath) === file));
  for (const report of reports) {
    assert.deepEqual(report.messages, [], path.relative(cwd, report.filePath));
  }
});
