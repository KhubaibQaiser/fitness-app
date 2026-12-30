import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../packages/ui');
const eslint = new ESLint({ cwd });
const files = [
  'src/components/grams-stepper/grams-stepper-math.test.ts',
  'src/components/grams-stepper/grams-stepper-math.ts',
  'src/components/grams-stepper/grams-stepper.tsx',
  'src/components/grams-stepper/use-grams-stepper.ts',
];
const strictRules = ['@typescript-eslint/no-unsafe-type-assertion', 'outerkit/no-unnamed-effect'];
const sharedRules = ['boundaries/dependencies', 'no-restricted-globals', 'no-restricted-syntax'];

void test('strict Outerkit covers the four grams stepper files and preserves shared UI rules', async () => {
  const sibling = await eslint.calculateConfigForFile('src/components/form-icons.tsx');
  for (const rule of strictRules) {
    assert.equal(sibling.rules[rule], undefined, rule);
  }
  assert.notEqual(sibling.linterOptions.noInlineConfig, true);
  for (const rule of sharedRules) {
    assert.equal(sibling.rules[rule]?.[0], 2, rule);
  }

  for (const file of files) {
    const config = await eslint.calculateConfigForFile(file);
    for (const rule of strictRules) {
      assert.equal(config.rules[rule]?.[0], 2, `${file}: ${rule}`);
    }
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    for (const rule of sharedRules) {
      assert.deepEqual(config.rules[rule], sibling.rules[rule], `${file}: ${rule}`);
    }
  }
});
