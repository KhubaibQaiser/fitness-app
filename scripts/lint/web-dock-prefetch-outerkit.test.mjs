import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const cwd = path.resolve(import.meta.dirname, '../../apps/web');
const eslint = new ESLint({ cwd });
const files = ['lib/dock-prefetch.ts', 'lib/dock-prefetch.test.ts'];
const strictRule = 'outerkit/no-unnamed-effect';
const boundaryRule = 'boundaries/dependencies';

void test('strict Outerkit is scoped to the dock prefetch helper and its test', async () => {
  const neighbor = await eslint.calculateConfigForFile('app/(coach)/use-dock-prefetch.ts');
  assert.equal(neighbor.rules[strictRule], undefined);
  assert.notEqual(neighbor.linterOptions.noInlineConfig, true);
  assert.equal(neighbor.rules[boundaryRule]?.[0], 2);

  const neighboringLib = await eslint.calculateConfigForFile('lib/dock-prefetch-extra.ts');
  assert.equal(neighboringLib.rules[strictRule], undefined);
  assert.notEqual(neighboringLib.linterOptions.noInlineConfig, true);

  for (const file of files) {
    const exactPath = `apps/web/${file}`;
    assert.ok(
      rootConfig.some(
        (config) => config.files?.flat().includes(exactPath) && config.rules?.[strictRule],
      ),
      exactPath,
    );

    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.rules['@typescript-eslint/no-unsafe-type-assertion']?.[0], 2, file);
    assert.equal(config.rules['import-x/no-default-export']?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    assert.deepEqual(config.rules[boundaryRule], neighbor.rules[boundaryRule], file);
    for (const key of ['boundaries/root-path', 'boundaries/include', 'boundaries/elements']) {
      assert.deepEqual(config.settings[key], neighbor.settings[key], `${file}: ${key}`);
    }
  }
});

void test('both dock prefetch files pass strict lint from the web workspace', async () => {
  const reports = await eslint.lintFiles(files);
  assert.deepEqual(
    reports.map((report) => path.relative(cwd, report.filePath)).sort(),
    [...files].sort(),
  );
  for (const report of reports) {
    assert.deepEqual(report.messages, [], path.relative(cwd, report.filePath));
  }
});
