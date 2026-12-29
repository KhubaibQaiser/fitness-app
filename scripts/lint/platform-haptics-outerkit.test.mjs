import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const cwd = path.resolve(import.meta.dirname, '../../packages/platform');
const eslint = new ESLint({ cwd });
const hapticsFiles = ['haptics.ts', 'haptics.native.ts', 'haptics-map.ts', 'haptics.test.ts'].map(
  (file) => `src/${file}`,
);
const strictRule = 'outerkit/no-unnamed-effect';

void test('strict Outerkit is scoped to the four haptics files from the platform workspace', async () => {
  const neighbor = await eslint.calculateConfigForFile('src/index.ts');

  for (const file of ['src/index.ts', 'src/haptics-extra.ts']) {
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule], undefined, file);
    assert.notEqual(config.linterOptions.noInlineConfig, true, file);
  }

  for (const file of hapticsFiles) {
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
    assert.equal(config.settings['boundaries/root-path'], path.resolve(cwd, '../..'), file);
    for (const key of ['boundaries/include', 'boundaries/elements']) {
      assert.deepEqual(config.settings[key], neighbor.settings[key], file);
    }
  }
});

void test('all four haptics files pass strict lint from the platform workspace', async () => {
  const reports = await eslint.lintFiles(hapticsFiles);
  assert.deepEqual(
    reports.map((report) => path.relative(cwd, report.filePath)).sort(),
    [...hapticsFiles].sort(),
  );
  for (const report of reports) {
    assert.deepEqual(report.messages, [], path.relative(cwd, report.filePath));
  }
});
