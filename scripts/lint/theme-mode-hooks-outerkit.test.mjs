import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../packages/platform');
const eslint = new ESLint({ cwd });
const hooks = [
  'src/theme-mode-hooks/use-theme-preference.ts',
  'src/theme-mode-hooks/use-theme-preference.native.ts',
];
const rule = 'outerkit/no-unnamed-effect';

void test('strict Outerkit applies only to theme preference hooks from the platform workspace', async () => {
  const [web, native, provider, theme] = await Promise.all(
    [...hooks, 'src/theme-mode-provider.tsx', 'src/theme-mode.ts'].map((file) =>
      eslint.calculateConfigForFile(file),
    ),
  );
  for (const config of [web, native]) {
    assert.equal(config.rules[rule]?.[0], 2);
    assert.equal(config.linterOptions.noInlineConfig, true);
    for (const id of ['boundaries/dependencies', 'no-restricted-globals']) {
      assert.equal(config.rules[id]?.[0], 2);
      assert.deepEqual(config.rules[id], theme.rules[id]);
    }
    for (const key of ['boundaries/root-path', 'boundaries/include', 'boundaries/elements']) {
      assert.deepEqual(config.settings[key], theme.settings[key]);
    }
  }
  for (const config of [provider, theme]) {
    assert.equal(config.rules[rule], undefined);
    assert.notEqual(config.linterOptions.noInlineConfig, true);
  }
});

void test('theme preference hooks pass strict lint under the workspace config', async () => {
  const reports = await eslint.lintFiles(hooks);
  assert.equal(reports.length, hooks.length);
  for (const report of reports) {
    assert.deepEqual(report.messages, [], path.relative(cwd, report.filePath));
  }
});
