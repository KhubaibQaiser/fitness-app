import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const cwd = path.resolve(import.meta.dirname, '../../packages/ui');
const eslint = new ESLint({ cwd });
const folder = 'src/components/menu';
const lineIcon = 'src/components/menu-lines.tsx';
const files = [
  'menu.tsx',
  'menu.ios.tsx',
  'menu-types.ts',
  'use-menu.ts',
  'components/menu-item.tsx',
].map((name) => `${folder}/${name}`);
const neighbor = 'src/components/icon.tsx';
const strictRule = '@typescript-eslint/no-unsafe-type-assertion';
const sharedRules = ['boundaries/dependencies', 'no-restricted-globals', 'no-restricted-syntax'];

void test('strict Outerkit covers the Menu family and menu glyph and preserves shared UI rules', async () => {
  const outside = await eslint.calculateConfigForFile(neighbor);
  assert.equal(outside.rules[strictRule], undefined, neighbor);
  assert.notEqual(outside.linterOptions.noInlineConfig, true, neighbor);

  for (const pattern of [`${folder}/**`, lineIcon]) {
    const scope = `packages/ui/${pattern}`;
    assert.ok(
      rootConfig.some(
        (config) => config.files?.flat().includes(scope) && config.rules?.[strictRule],
      ),
      scope,
    );
  }
  for (const file of [...files, lineIcon]) {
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
