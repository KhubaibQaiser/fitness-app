import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const cwd = path.resolve(import.meta.dirname, '../../packages/ui');
const eslint = new ESLint({ cwd });
const folder = 'src/glass-deck';
const files = [
  'gd-anim.test.ts',
  'gd-anim.ts',
  'gd-flip-web.ts',
  'gd-flip.test.ts',
  'gd-flip.ts',
  'gd-focus-lens/gd-focus-lens-props.ts',
  'gd-focus-lens/gd-focus-lens.native.tsx',
  'gd-focus-lens/gd-focus-lens.tsx',
  'gd-icon/gd-icon-swap-spec.test.ts',
  'gd-icon/gd-icon-swap-spec.ts',
  'gd-keyframes.test.ts',
  'gd-keyframes.ts',
  'gd-list-logic.test.ts',
  'gd-list-logic.ts',
  'gd-motion.test.ts',
  'gd-motion.ts',
  'gd-open-move.test.ts',
  'gd-open-move.ts',
  'gd-sequence.native.ts',
  'gd-spring-curve.ts',
  'use-gd-flip.native.ts',
  'gd-focus-lens/use-gd-lens-move.ts',
  'gd-focus-lens/use-gd-lens.native.ts',
  'use-gd-row.native.ts',
  'use-gd-row.ts',
].map((name) => `${folder}/${name}`);
const neighbor = `${folder}/gd-text-props.ts`;
const strictRule = 'outerkit/no-unnamed-effect';
const sharedRules = ['boundaries/dependencies', 'no-restricted-globals', 'no-restricted-syntax'];

void test('strict Outerkit covers the Glass Deck focus lens and shared motion primitives', async () => {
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
