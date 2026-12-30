import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const cwd = path.resolve(import.meta.dirname, '../../packages/ui');
const eslint = new ESLint({ cwd });
const folder = 'src/components/card';
const files = ['card.tsx', 'card-shadow.ts', 'card-shadow.test.ts'].map(
  (name) => `${folder}/${name}`,
);
const neighbor = 'src/components/row-group/row-group-parts.tsx';
const strictRule = '@typescript-eslint/no-unsafe-type-assertion';
const sharedRules = ['boundaries/dependencies', 'no-restricted-globals', 'no-restricted-syntax'];

void test('strict Outerkit covers the Card folder and preserves shared UI rules', async () => {
  const scope = `packages/ui/${folder}/**`;
  assert.ok(
    rootConfig.some((config) => config.files?.flat().includes(scope) && config.rules?.[strictRule]),
    scope,
  );
  const outside = await eslint.calculateConfigForFile(neighbor);
  assert.equal(outside.rules[strictRule], undefined, neighbor);
  assert.notEqual(outside.linterOptions.noInlineConfig, true, neighbor);

  for (const file of files) {
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    for (const rule of sharedRules) {
      assert.equal(config.rules[rule]?.[0], 2, file);
      assert.deepEqual(config.rules[rule], outside.rules[rule], file);
    }
    for (const key of ['boundaries/root-path', 'boundaries/include', 'boundaries/elements']) {
      assert.deepEqual(config.settings[key], outside.settings[key], `${file} (${key})`);
    }
  }
});
