import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const repo = path.resolve(import.meta.dirname, '../..');
const cwd = path.join(repo, 'packages/platform');
const eslint = new ESLint({ cwd });
const files = [
  'src/glass-deck-look.ts',
  'src/glass-deck-surface-types.ts',
  'src/glass-deck-surface.android.test.ts',
  'src/glass-deck-surface.android.tsx',
  'src/glass-mode.native.ts',
];
const strictRule = 'outerkit/no-unnamed-effect';

void test('strict Outerkit covers the Android Glass Deck surface and its selected helpers', async () => {
  const unscopedFiles = ['src/glass-deck-surface.tsx', 'src/glass-deck-surface.ios.tsx'];
  const [web, ios] = await Promise.all(
    unscopedFiles.map((file) => eslint.calculateConfigForFile(file)),
  );

  for (const [index, config] of [web, ios].entries()) {
    assert.equal(config.rules[strictRule], undefined, unscopedFiles[index]);
    assert.notEqual(config.linterOptions.noInlineConfig, true, unscopedFiles[index]);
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
      assert.deepEqual(config.rules[rule], web.rules[rule], file);
    }
    assert.equal(config.settings['boundaries/root-path'], repo, file);
    for (const key of ['boundaries/include', 'boundaries/elements']) {
      assert.deepEqual(config.settings[key], web.settings[key], file);
    }
  }
});

void test('the Android Glass Deck scope passes strict lint from the platform workspace', async () => {
  const reports = await eslint.lintFiles(files);
  assert.deepEqual(
    reports.map((report) => path.relative(cwd, report.filePath)).sort(),
    files.toSorted(),
  );
  for (const report of reports) {
    assert.deepEqual(report.messages, [], path.relative(cwd, report.filePath));
  }
});
