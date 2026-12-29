import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const repo = path.resolve(import.meta.dirname, '../..');
const mobile = path.join(repo, 'apps/mobile');
const fontGate = path.join(mobile, 'src/use-font-gate.ts');
const providerTest = path.join(mobile, 'src/__tests__/mobile-providers.test.tsx');
const neighbors = [
  'app/_layout.tsx',
  'src/mobile-providers.tsx',
  'src/__tests__/root-layout-guards.test.tsx',
].map((file) => path.join(mobile, file));
const todayRoute = path.join(mobile, 'app/(coach)/(today)/index.tsx');
const namedEffectRule = 'outerkit/no-unnamed-effect';
const unsafeAssertionRule = '@typescript-eslint/no-unsafe-type-assertion';
const boundaryRule = 'boundaries/dependencies';

void test('strict Expo lint covers the font gate and its test while retaining boundaries and route exclusions', async () => {
  for (const cwd of [repo, mobile]) {
    const eslint = new ESLint({ cwd });
    const outside = await eslint.calculateConfigForFile(neighbors[0]);
    for (const file of neighbors) {
      const config = await eslint.calculateConfigForFile(file);
      assert.equal(config.rules[namedEffectRule], undefined, file);
      assert.equal(config.rules[unsafeAssertionRule], undefined, file);
      assert.notEqual(config.linterOptions.noInlineConfig, true, file);
    }

    for (const file of [fontGate, providerTest]) {
      const config = await eslint.calculateConfigForFile(file);
      assert.equal(config.rules[namedEffectRule]?.[0], 2, file);
      assert.equal(config.rules[unsafeAssertionRule]?.[0], 2, file);
      assert.equal(config.rules['import-x/no-default-export']?.[0], 2, file);
      assert.equal(config.linterOptions.noInlineConfig, true, file);
      assert.equal(config.rules[boundaryRule]?.[0], 2, file);
      assert.deepEqual(config.rules[boundaryRule], outside.rules[boundaryRule], file);
      for (const key of ['boundaries/root-path', 'boundaries/include', 'boundaries/elements']) {
        assert.deepEqual(config.settings[key], outside.settings[key], file);
      }
    }

    const route = await eslint.calculateConfigForFile(todayRoute);
    assert.equal(route.rules[namedEffectRule]?.[0], 2, todayRoute);
    assert.equal(route.rules['import-x/no-default-export'], undefined, todayRoute);
    assert.equal(await eslint.isPathIgnored(path.join(mobile, '.expo/types/router.d.ts')), true);
  }
});

void test('both font gate files pass strict lint from the mobile workspace', async () => {
  const eslint = new ESLint({ cwd: mobile });
  const reports = await eslint.lintFiles([fontGate, providerTest]);
  assert.equal(reports.length, 2);
  for (const report of reports) {
    assert.deepEqual(report.messages, [], path.relative(mobile, report.filePath));
  }
});
