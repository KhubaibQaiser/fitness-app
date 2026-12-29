import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const repo = path.resolve(import.meta.dirname, '../..');
const mobile = path.join(repo, 'apps/mobile');
const files = ['src/param-id.ts', 'src/__tests__/param-id.test.ts'].map((file) =>
  path.join(mobile, file),
);
const neighbors = [
  'src/configure-mobile-api.ts',
  'src/__tests__/configure-mobile-api.test.ts',
  'app/_layout.tsx',
].map((file) => path.join(mobile, file));
const todayRoute = path.join(mobile, 'app/(coach)/(today)/index.tsx');
const strictRules = ['outerkit/no-unnamed-effect', '@typescript-eslint/no-unsafe-type-assertion'];
const boundaryRule = 'boundaries/dependencies';
const defaultExportRule = 'import-x/no-default-export';

void test('strict Expo lint covers the param ID files and preserves boundaries and route exports', async () => {
  for (const cwd of [repo, mobile]) {
    const eslint = new ESLint({ cwd });
    const outside = await eslint.calculateConfigForFile(neighbors[0]);
    for (const file of neighbors) {
      const config = await eslint.calculateConfigForFile(file);
      for (const rule of strictRules) {
        assert.equal(config.rules[rule], undefined, `${file}: ${rule}`);
      }
      assert.notEqual(config.linterOptions.noInlineConfig, true, file);
    }

    for (const file of files) {
      const config = await eslint.calculateConfigForFile(file);
      for (const rule of [...strictRules, defaultExportRule]) {
        assert.equal(config.rules[rule]?.[0], 2, `${file}: ${rule}`);
      }
      assert.equal(config.linterOptions.noInlineConfig, true, file);
      assert.equal(config.rules[boundaryRule]?.[0], 2, file);
      assert.deepEqual(config.rules[boundaryRule], outside.rules[boundaryRule], file);
      for (const key of ['boundaries/root-path', 'boundaries/include', 'boundaries/elements']) {
        assert.deepEqual(config.settings[key], outside.settings[key], `${file}: ${key}`);
      }
    }

    const route = await eslint.calculateConfigForFile(todayRoute);
    assert.equal(route.rules[strictRules[0]]?.[0], 2, todayRoute);
    assert.equal(route.rules[defaultExportRule], undefined, todayRoute);
  }
});

void test('the param ID files pass strict lint from the mobile workspace', async () => {
  const eslint = new ESLint({ cwd: mobile });
  const reports = await eslint.lintFiles(files);
  assert.equal(reports.length, files.length);
  for (const report of reports) {
    assert.deepEqual(report.messages, [], path.relative(mobile, report.filePath));
  }
});
