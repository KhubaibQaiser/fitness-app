import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const cwd = path.resolve(import.meta.dirname, '../../packages/ui');
const eslint = new ESLint({ cwd });
const components = 'src/components';
const scopes = [
  'form-keyboard-root/**',
  'page-header.tsx',
  'screen.tsx',
  'sticky-form-footer.tsx',
  'sticky-header/**',
].map((name) => `${components}/${name}`);
const files = [
  'form-keyboard-root/form-keyboard-root-types.ts',
  'form-keyboard-root/form-keyboard-root.native.tsx',
  'form-keyboard-root/form-keyboard-root.tsx',
  'page-header.tsx',
  'screen.tsx',
  'sticky-form-footer.tsx',
  'sticky-header/sticky-header.native.tsx',
  'sticky-header/sticky-header.tsx',
].map((name) => `${components}/${name}`);
const neighbor = `${components}/error-boundary.tsx`;
const strictRule = 'outerkit/no-unnamed-effect';
const sharedRules = ['boundaries/dependencies', 'no-restricted-globals', 'no-restricted-syntax'];

void test('strict Outerkit covers shared screen and keyboard layouts', async () => {
  const outside = await eslint.calculateConfigForFile(neighbor);
  assert.equal(outside.rules[strictRule], undefined, neighbor);
  assert.notEqual(outside.linterOptions.noInlineConfig, true, neighbor);
  for (const scope of scopes) {
    const exactPath = `packages/ui/${scope}`;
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
