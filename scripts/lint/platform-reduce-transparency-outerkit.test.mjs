import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const repo = path.resolve(import.meta.dirname, '../..');
const cwd = path.join(repo, 'packages/platform');
const eslint = new ESLint({ cwd });
const files = [
  'src/reduce-transparency.ts',
  'src/reduce-transparency-store.ts',
  'src/reduce-transparency.native.ts',
  'src/reduce-transparency.native.test.ts',
];
const strictRule = 'outerkit/no-unnamed-effect';

void test('strict Outerkit covers only the four reduce-transparency files in this scope', async () => {
  const neighbor = await eslint.calculateConfigForFile('src/storage.ts');
  for (const file of [
    'src/storage.ts',
    'src/reduce-transparency.test.ts',
    'src/reduce-transparency-extra.ts',
  ]) {
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule], undefined, file);
    assert.notEqual(config.linterOptions.noInlineConfig, true, file);
  }

  for (const file of files) {
    const exactPath = `packages/platform/${file}`;
    assert.ok(
      rootConfig.some(
        (config) => config.files?.flat().includes(exactPath) && config.rules?.[strictRule],
      ),
      exactPath,
    );

    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    for (const rule of ['boundaries/dependencies', 'no-restricted-globals']) {
      assert.equal(config.rules[rule]?.[0], 2, file);
      assert.deepEqual(config.rules[rule], neighbor.rules[rule], file);
    }
    assert.equal(config.settings['boundaries/root-path'], repo, file);
    for (const key of ['boundaries/include', 'boundaries/elements']) {
      assert.deepEqual(config.settings[key], neighbor.settings[key], file);
    }
  }
});

void test('the four reduce-transparency files pass strict lint from the platform workspace', async () => {
  const reports = await eslint.lintFiles(files);
  assert.deepEqual(
    reports.map((report) => path.relative(cwd, report.filePath)).sort(),
    files.toSorted(),
  );
  for (const report of reports) {
    assert.deepEqual(report.messages, [], path.relative(cwd, report.filePath));
  }
});
