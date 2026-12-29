import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../apps/web');
const eslint = new ESLint({ cwd });
const viewport = 'app/(coach)/(viewport)';
const tools = `${viewport}/tools`;
const toolRoutes = [
  '(deck)/layout.tsx',
  '(deck)/loading.tsx',
  '(deck)/page.tsx',
  'meals/page.tsx',
  'targets/page.tsx',
].map((file) => `${tools}/${file}`);
const notificationRoutes = ['layout.tsx', 'loading.tsx', 'page.tsx'].map(
  (file) => `${viewport}/notifications/${file}`,
);
const routes = [...toolRoutes, ...notificationRoutes];
const strictRule = 'outerkit/no-unnamed-effect';
const defaultExportRule = 'import-x/no-default-export';
const boundaryRule = 'boundaries/dependencies';

void test('strict Outerkit is scoped to Tools and Notifications and permits Next.js route defaults', async () => {
  const neighbor = await eslint.calculateConfigForFile(`${viewport}/settings/(account)/page.tsx`);
  assert.equal(neighbor.rules[strictRule], undefined);
  assert.notEqual(neighbor.linterOptions.noInlineConfig, true);
  assert.equal(neighbor.rules[boundaryRule]?.[0], 2);

  for (const file of routes) {
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    assert.equal(config.rules[defaultExportRule], undefined, file);
    assert.equal(config.rules[boundaryRule]?.[0], 2, file);
    assert.deepEqual(config.rules[boundaryRule], neighbor.rules[boundaryRule], file);
    for (const key of ['boundaries/root-path', 'boundaries/include', 'boundaries/elements']) {
      assert.deepEqual(config.settings[key], neighbor.settings[key], `${file}: ${key}`);
    }
  }

  const colocated = await eslint.calculateConfigForFile(`${tools}/meals/meal-summary.tsx`);
  assert.equal(colocated.rules[defaultExportRule]?.[0], 2);
});

void test('Tools and Notifications routes pass lint under the web workspace config', async () => {
  const reports = await eslint.lintFiles(routes);
  assert.equal(reports.length, routes.length);
  for (const report of reports) {
    assert.deepEqual(report.messages, [], path.relative(cwd, report.filePath));
  }
});
