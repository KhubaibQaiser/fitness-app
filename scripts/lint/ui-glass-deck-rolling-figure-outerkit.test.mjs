import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const cwd = path.resolve(import.meta.dirname, '../../packages/ui');
const eslint = new ESLint({ cwd });
const folder = 'src/glass-deck';
const files = [
  'gd-roll/gd-roll-maths.test.ts',
  'gd-roll/gd-roll-maths.ts',
  'gd-roll/gd-roll-native.ts',
  'gd-roll/gd-roll.tsx',
  'gd-roll/use-gd-roll-motion.native.ts',
  'gd-roll/use-gd-roll-motion.test.ts',
  'gd-roll/use-gd-roll-motion.ts',
  'gd-roll/use-gd-roll.ts',
].map((name) => `${folder}/${name}`);
const neighbor = `${folder}/gd-roll/gd-roll.native.tsx`;
const strictRule = 'outerkit/no-unnamed-effect';
const sharedRules = ['boundaries/dependencies', 'no-restricted-globals', 'no-restricted-syntax'];

void test('strict Outerkit covers the Glass Deck rolling figure support and web renderer', async () => {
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
  }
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
