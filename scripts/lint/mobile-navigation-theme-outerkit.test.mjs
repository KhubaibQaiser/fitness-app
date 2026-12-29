import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const repo = path.resolve(import.meta.dirname, '../..');
const mobile = path.join(repo, 'apps/mobile');
const themeFiles = [
  'navigation-theme.tsx',
  'use-navigation-theme.ts',
  '__tests__/navigation-theme.test.tsx',
  '__tests__/root-layout-navigation-theme.test.tsx',
].map((file) => path.join(mobile, 'src/navigation-theme', file));
const callers = ['app/_layout.tsx', 'src/__tests__/root-layout-guards.test.tsx'].map((file) =>
  path.join(mobile, file),
);
const strictRule = 'outerkit/no-barrel-index';
const boundaryRule = 'boundaries/dependencies';

void test('strict Expo lint covers the navigation theme but leaves its callers outside the scope', async () => {
  for (const cwd of [repo, mobile]) {
    const eslint = new ESLint({ cwd });
    for (const file of callers) {
      const outside = await eslint.calculateConfigForFile(file);
      assert.equal(outside.rules[strictRule], undefined, file);
      assert.notEqual(outside.linterOptions.noInlineConfig, true, file);
    }

    const outside = await eslint.calculateConfigForFile(callers[0]);
    for (const file of themeFiles) {
      const config = await eslint.calculateConfigForFile(file);
      assert.equal(config.rules[strictRule]?.[0], 2, file);
      assert.equal(config.linterOptions.noInlineConfig, true, file);
      assert.equal(config.rules['import-x/no-default-export']?.[0], 2, file);
      assert.equal(config.rules[boundaryRule]?.[0], 2, file);
      assert.deepEqual(config.rules[boundaryRule], outside.rules[boundaryRule], file);
      for (const key of ['boundaries/root-path', 'boundaries/include', 'boundaries/elements']) {
        assert.deepEqual(config.settings[key], outside.settings[key], file);
      }
    }
  }
});

void test('the navigation-theme folder passes strict lint under the mobile workspace config', async () => {
  const eslint = new ESLint({ cwd: mobile });
  const reports = await eslint.lintFiles(['src/navigation-theme']);
  assert.ok(themeFiles.every((file) => reports.some((report) => report.filePath === file)));
  for (const report of reports) {
    assert.deepEqual(report.messages, [], path.relative(mobile, report.filePath));
  }
});
