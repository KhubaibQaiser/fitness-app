import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const repo = path.resolve(import.meta.dirname, '../..');
const mobile = path.join(repo, 'apps/mobile');
const route = 'app/(coach)/(today)';
const todayFiles = ['_layout.tsx', 'index.tsx'].map((name) => path.join(mobile, route, name));
const neighbor = path.join(mobile, 'app/enter/index.tsx');
const strictRule = 'outerkit/no-unnamed-effect';
const boundaryRule = 'boundaries/dependencies';

void test('Today opts into strict Expo lint from both the repo and mobile workspace', async () => {
  for (const cwd of [repo, mobile]) {
    const eslint = new ESLint({ cwd });
    const outside = await eslint.calculateConfigForFile(neighbor);
    assert.equal(outside.rules[strictRule], undefined, cwd);
    assert.notEqual(outside.linterOptions.noInlineConfig, true, cwd);

    for (const file of todayFiles) {
      const config = await eslint.calculateConfigForFile(file);
      assert.equal(config.rules[strictRule]?.[0], 2, file);
      assert.equal(config.linterOptions.noInlineConfig, true, file);
      assert.equal(config.rules['import-x/no-default-export'], undefined, file);
      assert.equal(config.rules[boundaryRule]?.[0], 2, file);
      assert.deepEqual(config.rules[boundaryRule], outside.rules[boundaryRule], file);
      for (const key of ['boundaries/root-path', 'boundaries/include', 'boundaries/elements']) {
        assert.deepEqual(config.settings[key], outside.settings[key], file);
      }
    }
  }
});

void test('both Today routes pass strict lint under the mobile workspace config', async () => {
  const eslint = new ESLint({ cwd: mobile });
  const reports = await eslint.lintFiles(todayFiles);
  assert.equal(reports.length, todayFiles.length);
  for (const report of reports) {
    assert.deepEqual(report.messages, [], path.relative(mobile, report.filePath));
  }
});
