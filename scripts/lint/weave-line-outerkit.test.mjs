import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../packages/ui');
const eslint = new ESLint({ cwd });
const files = ['use-weave-line-animation.ts', 'weave-line.test.ts', 'weave-line.tsx'].map(
  (name) => `src/components/${name}`,
);

void test('strict Outerkit covers the weave files and preserves the UI boundaries', async () => {
  const sibling = await eslint.calculateConfigForFile('src/components/use-theme-colours.ts');
  const effectRule = 'outerkit/effect-in-hook-file';
  assert.equal(sibling.rules[effectRule], undefined);
  assert.notEqual(sibling.linterOptions.noInlineConfig, true);

  for (const file of files) {
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[effectRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    for (const rule of [
      'boundaries/dependencies',
      'no-restricted-globals',
      'no-restricted-syntax',
    ]) {
      assert.equal(config.rules[rule]?.[0], 2, file);
      assert.deepEqual(config.rules[rule], sibling.rules[rule], file);
    }
    for (const setting of ['boundaries/root-path', 'boundaries/include', 'boundaries/elements']) {
      assert.deepEqual(config.settings[setting], sibling.settings[setting], file);
    }
  }

  const reports = await eslint.lintFiles(files);
  assert.equal(reports.length, files.length);
  for (const report of reports) {
    assert.deepEqual(report.messages, [], path.relative(cwd, report.filePath));
  }
});
