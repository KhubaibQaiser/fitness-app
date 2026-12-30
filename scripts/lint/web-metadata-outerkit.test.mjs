import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../apps/web');
const eslint = new ESLint({ cwd });
const strictRule = 'outerkit/no-unnamed-effect';
const boundaryRule = 'boundaries/dependencies';

void test('strict Outerkit covers crawler metadata and Next.js configuration tests', async () => {
  const baseline = await eslint.calculateConfigForFile('app/layout.tsx');
  assert.equal(baseline.rules[strictRule], undefined);
  assert.equal(baseline.rules[boundaryRule]?.[0], 2);

  for (const file of ['app/robots.ts', 'lib/agent-rules.test.ts', 'lib/app-metadata.test.ts']) {
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    assert.deepEqual(config.rules[boundaryRule], baseline.rules[boundaryRule], file);
    for (const key of ['boundaries/root-path', 'boundaries/include', 'boundaries/elements']) {
      assert.deepEqual(config.settings[key], baseline.settings[key], `${file}: ${key}`);
    }
  }

  const robots = await eslint.calculateConfigForFile('app/robots.ts');
  assert.equal(robots.rules['import-x/no-default-export'], undefined);
});
