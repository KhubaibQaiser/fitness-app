import assert from 'node:assert/strict';
import { globSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../packages/app');
const eslint = new ESLint({ cwd });
const folder = 'src/components/body-fat-estimate';
const strictRule = '@typescript-eslint/no-unsafe-type-assertion';
const boundaryRule = 'boundaries/dependencies';

void test('strict Outerkit is scoped to the body-fat estimate folder', async () => {
  const neighbor = await eslint.calculateConfigForFile('src/components/use-route-retry.ts');
  assert.equal(neighbor.rules[strictRule], undefined);
  assert.notEqual(neighbor.linterOptions.noInlineConfig, true);
  assert.equal(neighbor.rules[boundaryRule]?.[0], 2);

  const files = globSync(`${folder}/**/*.{ts,tsx}`, { cwd });
  assert.ok(files.length >= 4);
  for (const file of files) {
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    assert.deepEqual(config.rules[boundaryRule], neighbor.rules[boundaryRule], file);
  }
});
