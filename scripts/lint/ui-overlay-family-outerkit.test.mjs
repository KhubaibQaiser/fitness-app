import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const cwd = path.resolve(import.meta.dirname, '../../packages/ui');
const eslint = new ESLint({ cwd });
const components = 'src/components';
const sideSheet = `${components}/gymos-side-sheet`;
const siblings = [
  'gymos-modal.tsx',
  'gymos-sheet/gymos-sheet-motion.ts',
  'gymos-sheet/gymos-sheet.tsx',
  'gymos-sheet/sheet-header.tsx',
  'use-overlay-shadow.native.ts',
  'use-overlay-shadow.ts',
  'gymos-sheet/use-sheet-glass.ts',
].map((name) => `${components}/${name}`);
const files = [...siblings, `${sideSheet}/gymos-side-sheet.tsx`, `${sideSheet}/use-side-sheet.ts`];
const neighbor = `${components}/date-field/date-field.tsx`;
const strictRule = '@typescript-eslint/no-unsafe-type-assertion';
const sharedRules = ['boundaries/dependencies', 'no-restricted-globals', 'no-restricted-syntax'];

void test('strict Outerkit covers the shared modal and sheet components', async () => {
  const outside = await eslint.calculateConfigForFile(neighbor);
  assert.equal(outside.rules[strictRule], undefined, neighbor);
  assert.notEqual(outside.linterOptions.noInlineConfig, true, neighbor);
  for (const scope of [...siblings, `${sideSheet}/**`]) {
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
