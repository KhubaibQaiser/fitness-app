import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const repo = path.resolve(import.meta.dirname, '../..');
const mobile = path.join(repo, 'apps/mobile');
const launchFiles = ['src/expo-go-launch-path.ts', 'src/__tests__/expo-go-launch-path.test.ts'];
const adjacentFiles = [
  'app/_layout.tsx',
  'src/configure-mobile-api.ts',
  'src/__tests__/root-layout-guards.test.tsx',
];
const todayRoute = 'app/(coach)/(today)/index.tsx';
const strictRule = 'outerkit/no-barrel-index';
const boundaryRule = 'boundaries/dependencies';

void test('strict Expo lint covers the launch helper and its test while preserving adjacent configs', async () => {
  for (const cwd of [repo, mobile]) {
    const eslint = new ESLint({ cwd });
    const outside = await eslint.calculateConfigForFile(path.join(mobile, adjacentFiles[0]));

    for (const file of adjacentFiles) {
      const config = await eslint.calculateConfigForFile(path.join(mobile, file));
      assert.equal(config.rules[strictRule], undefined, file);
      assert.notEqual(config.linterOptions.noInlineConfig, true, file);
    }

    for (const file of launchFiles) {
      const config = await eslint.calculateConfigForFile(path.join(mobile, file));
      assert.equal(config.rules[strictRule]?.[0], 2, file);
      assert.equal(config.linterOptions.noInlineConfig, true, file);
      assert.equal(config.rules['import-x/no-default-export']?.[0], 2, file);
      assert.equal(config.rules[boundaryRule]?.[0], 2, file);
      assert.deepEqual(config.rules[boundaryRule], outside.rules[boundaryRule], file);
      for (const key of ['boundaries/root-path', 'boundaries/include', 'boundaries/elements']) {
        assert.deepEqual(config.settings[key], outside.settings[key], file);
      }
    }

    const route = await eslint.calculateConfigForFile(path.join(mobile, todayRoute));
    assert.equal(route.rules[strictRule]?.[0], 2, todayRoute);
    assert.equal(route.rules['import-x/no-default-export'], undefined, todayRoute);
    assert.equal(outside.rules['import-x/no-default-export'], undefined, adjacentFiles[0]);
  }
});

void test('the launch helper and its test pass strict lint from the mobile workspace', async () => {
  const eslint = new ESLint({ cwd: mobile });
  const reports = await eslint.lintFiles(launchFiles);
  assert.deepEqual(
    reports.map((report) => path.relative(mobile, report.filePath)).sort(),
    [...launchFiles].sort(),
  );
  for (const report of reports) {
    assert.deepEqual(report.messages, [], path.relative(mobile, report.filePath));
  }
});
