import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../apps/web');
const eslint = new ESLint({ cwd });
const routes = [
  'app/dev/calendar/calendar-fixture-field.tsx',
  'app/dev/calendar/calendar-fixture.tsx',
  'app/dev/calendar/page.tsx',
];
const assertionRule = '@typescript-eslint/no-unsafe-type-assertion';
const strictRule = 'outerkit/no-unnamed-effect';
const defaultExportRule = 'import-x/no-default-export';
const boundaryRule = 'boundaries/dependencies';

void test('strict Outerkit covers the development calendar and preserves the Next.js page default', async () => {
  const neighbor = await eslint.calculateConfigForFile('app/dev/today/page.tsx');
  assert.equal(neighbor.rules[strictRule], undefined);
  assert.notEqual(neighbor.linterOptions.noInlineConfig, true);
  assert.equal(neighbor.rules[boundaryRule]?.[0], 2);

  for (const file of routes) {
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.rules[assertionRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    assert.equal(
      config.rules[defaultExportRule]?.[0],
      file.endsWith('/page.tsx') ? undefined : 2,
      file,
    );
    assert.deepEqual(config.rules[boundaryRule], neighbor.rules[boundaryRule], file);
    for (const key of ['boundaries/root-path', 'boundaries/include', 'boundaries/elements']) {
      assert.deepEqual(config.settings[key], neighbor.settings[key], `${file}: ${key}`);
    }
  }
});
