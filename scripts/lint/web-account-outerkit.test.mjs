import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../apps/web');
const eslint = new ESLint({ cwd });
const settings = 'app/(coach)/(viewport)/settings';
const routes = ['layout.tsx', 'loading.tsx', 'page.tsx'].map(
  (file) => `${settings}/(account)/${file}`,
);
const strictRule = 'outerkit/no-unnamed-effect';
const defaultExportRule = 'import-x/no-default-export';
const boundaryRule = 'boundaries/dependencies';

void test('strict Outerkit covers Account and permits Next.js route defaults', async () => {
  const neighbor = await eslint.calculateConfigForFile(`${settings}/meal-planner/page.tsx`);
  assert.equal(neighbor.rules[strictRule], undefined);
  assert.notEqual(neighbor.linterOptions.noInlineConfig, true);
  assert.equal(neighbor.rules[boundaryRule]?.[0], 2);

  for (const file of routes) {
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    assert.equal(config.rules[defaultExportRule], undefined, file);
    assert.deepEqual(config.rules[boundaryRule], neighbor.rules[boundaryRule], file);
    for (const key of ['boundaries/root-path', 'boundaries/include', 'boundaries/elements']) {
      assert.deepEqual(config.settings[key], neighbor.settings[key], `${file}: ${key}`);
    }
  }
});

void test('Account routes pass lint under the web workspace config', async () => {
  const reports = await eslint.lintFiles(routes);
  assert.equal(reports.length, routes.length);
  for (const report of reports) {
    assert.deepEqual(report.messages, [], path.relative(cwd, report.filePath));
  }
});
