import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const cwd = path.resolve(import.meta.dirname, '../../packages/ui');
const eslint = new ESLint({ cwd });
const folder = 'src/glass-deck';
const files = [
  'colors.test.ts',
  'colors.ts',
  'font-family.native.ts',
  'font-family.ts',
  'glass-deck-recipe/glass-deck-vars-style.tsx',
  'glass-spec.test.ts',
  'glass-spec.ts',
  'glass-tuning.test.ts',
  'glass-web-css.ts',
  'gradient-line.test.ts',
  'gradient-line.ts',
  'mode.ts',
  'native-styles.ts',
  'radii.ts',
  'glass-deck-recipe/recipe-styles.ts',
  'shadows.ts',
  'spacing.ts',
  'text-style.ts',
  'tokens.test.ts',
  'tuning.ts',
  'use-glass-deck-mode.ts',
  'web-vars.ts',
].map((name) => `${folder}/${name}`);
const neighbor = `${folder}/gd-week-ring/gd-week-ring.native.tsx`;
const strictRule = '@typescript-eslint/no-unsafe-type-assertion';
const sharedRules = ['boundaries/dependencies', 'no-restricted-globals', 'no-restricted-syntax'];

void test('strict Outerkit covers the Glass Deck tokens and surface styles', async () => {
  const outside = await eslint.calculateConfigForFile(neighbor);
  assert.equal(outside.rules[strictRule], undefined, neighbor);
  assert.notEqual(outside.linterOptions.noInlineConfig, true, neighbor);

  for (const file of files) {
    const exactPath = `packages/ui/${file}`;
    assert.ok(
      rootConfig.some(
        (config) => config.files?.flat().includes(exactPath) && config.rules?.[strictRule],
      ),
      exactPath,
    );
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
