import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const repo = path.resolve(import.meta.dirname, '../..');
const cwd = path.join(repo, 'apps/web');
const eslint = new ESLint({ cwd });
const coach = 'app/(coach)';
const viewport = `${coach}/(viewport)`;
const routes = [
  'app/not-found.tsx',
  `${coach}/not-found.tsx`,
  `${viewport}/[...missing]/page.tsx`,
  `${viewport}/[...missing]/loading.tsx`,
];
const neighbors = [
  'app/layout.tsx',
  `${coach}/layout.tsx`,
  `${viewport}/layout.tsx`,
  ...['forgot-password', 'login', 'signup'].map(
    (route) => `app/(public)/${route}/[...missing]/page.tsx`,
  ),
];
const strictRules = ['outerkit/no-unnamed-effect', '@typescript-eslint/no-unsafe-type-assertion'];
const boundaryRule = 'boundaries/dependencies';

void test('strict Outerkit applies to the four 404 entries and preserves Next.js defaults and boundaries', async () => {
  const baseline = await eslint.calculateConfigForFile('app/layout.tsx');
  assert.equal(baseline.rules[boundaryRule]?.[0], 2);
  assert.equal(baseline.settings['boundaries/root-path'], repo);

  for (const file of routes) {
    const config = await eslint.calculateConfigForFile(file);
    for (const rule of strictRules) {
      assert.equal(config.rules[rule]?.[0], 2, `${file}: ${rule}`);
    }
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    assert.equal(config.rules['import-x/no-default-export'], undefined, file);
    assert.deepEqual(config.rules[boundaryRule], baseline.rules[boundaryRule], file);
    for (const key of ['boundaries/root-path', 'boundaries/include', 'boundaries/elements']) {
      assert.deepEqual(config.settings[key], baseline.settings[key], `${file}: ${key}`);
    }
  }

  for (const file of neighbors) {
    const config = await eslint.calculateConfigForFile(file);
    for (const rule of strictRules) {
      assert.equal(config.rules[rule], undefined, `${file}: ${rule}`);
    }
    assert.notEqual(config.linterOptions.noInlineConfig, true, file);
  }
});

void test('the four 404 entries pass lint under the web workspace config', async () => {
  const reports = await eslint.lintFiles(routes);
  assert.deepEqual(
    reports.map((report) => path.relative(cwd, report.filePath)).sort(),
    routes.toSorted(),
  );
  for (const report of reports) {
    assert.deepEqual(report.messages, [], path.relative(cwd, report.filePath));
  }
});
