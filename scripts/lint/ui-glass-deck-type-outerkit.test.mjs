import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const cwd = path.resolve(import.meta.dirname, '../../packages/ui');
const eslint = new ESLint({ cwd });
const folder = 'src/glass-deck';
const files = ['doc-tables.ts', 'type-doc.test.ts', 'type-roles.ts', 'type.test.ts'].map(
  (name) => `${folder}/${name}`,
);
const neighbors = ['doc-section.ts', 'font-family.ts', 'text-style.ts'];
const strictRule = '@typescript-eslint/no-unsafe-type-assertion';

void test('strict Outerkit covers the four Glass Deck type files by exact path', async () => {
  for (const name of neighbors) {
    const file = `${folder}/${name}`;
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule], undefined, file);
    assert.notEqual(config.linterOptions.noInlineConfig, true, file);
  }

  const baseline = await eslint.calculateConfigForFile(`${folder}/text-style.ts`);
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
    for (const rule of [
      'boundaries/dependencies',
      'no-restricted-globals',
      'no-restricted-syntax',
    ]) {
      assert.equal(config.rules[rule]?.[0], 2, `${file} (${rule})`);
      assert.deepEqual(config.rules[rule], baseline.rules[rule], `${file} (${rule})`);
    }
  }
});

void test('the four Glass Deck type files pass strict lint from the UI workspace', async () => {
  const reports = await eslint.lintFiles(files);
  assert.deepEqual(
    reports.map((report) => path.relative(cwd, report.filePath)).sort(),
    files.toSorted(),
  );
  for (const report of reports) {
    assert.deepEqual(report.messages, [], path.relative(cwd, report.filePath));
  }
});
