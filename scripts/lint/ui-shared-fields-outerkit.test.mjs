import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const cwd = path.resolve(import.meta.dirname, '../../packages/ui');
const eslint = new ESLint({ cwd });
const components = 'src/components';
const scopes = [
  'field-box.tsx',
  'field-css.ts',
  'field-label.tsx',
  'field-message.tsx',
  'field-style.tsx',
  'field-unit.tsx',
  'form-field-handle.ts',
  'form-section.tsx',
  'height-field.tsx',
  'form-field/**',
  'phone-field/**',
].map((name) => `${components}/${name}`);
const files = [
  'field-box.tsx',
  'field-css.ts',
  'field-label.tsx',
  'field-message.tsx',
  'field-style.tsx',
  'field-unit.tsx',
  'form-field-handle.ts',
  'form-section.tsx',
  'height-field.tsx',
  'form-field/form-field.tsx',
  'form-field/use-field-focus-handle.ts',
  'phone-field/phone-field.tsx',
  'phone-field/phone-field-types.ts',
  'phone-field/components/country-code-select/country-code-select.tsx',
  'phone-field/components/country-code-select/country-code-select.native.tsx',
].map((name) => `${components}/${name}`);
const neighbor = `${components}/form-icons.tsx`;
const strictRule = '@typescript-eslint/no-unsafe-type-assertion';
const sharedRules = ['boundaries/dependencies', 'no-restricted-globals', 'no-restricted-syntax'];

void test('strict Outerkit covers the shared form and phone fields', async () => {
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
