import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../packages/app');
const eslint = new ESLint({ cwd });
const strictRule = 'outerkit/no-unnamed-effect';
const boundaryRule = 'boundaries/dependencies';

void test('strict Outerkit covers Meal Instructions presentation and editor support and preserves app boundaries', async () => {
  const neighbor = await eslint.calculateConfigForFile(
    'src/features/meal-instructions-deck/use-meal-instructions-screen.ts',
  );
  assert.equal(neighbor.rules[strictRule], undefined);
  assert.equal(neighbor.rules[boundaryRule]?.[0], 2);

  for (const entry of [
    'meal-instructions-after.tsx',
    'meal-instructions-bar.tsx',
    'meal-instructions-chip.tsx',
    'meal-instructions-copy.test.ts',
    'meal-instructions-copy.ts',
    'meal-instructions-field.tsx',
    'meal-instructions-head.tsx',
    'meal-instructions-loading.tsx',
    'meal-instructions-message.tsx',
    'meal-instructions-page.tsx',
    'meal-instructions-pane.tsx',
    'meal-instructions-screen.tsx',
    'meal-instructions-sky.tsx',
    'meal-instructions-slot.tsx',
    'meal-instructions-tools.tsx',
    'use-meal-instructions-editor.ts',
    'use-meal-instructions-reveal.ts',
    'use-meal-instructions-slot.ts',
    'use-meal-instructions-tools.ts',
  ]) {
    const file = `src/features/meal-instructions-deck/${entry}`;
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    assert.deepEqual(config.rules[boundaryRule], neighbor.rules[boundaryRule], file);
    for (const key of ['boundaries/root-path', 'boundaries/include', 'boundaries/elements']) {
      assert.deepEqual(config.settings[key], neighbor.settings[key], `${file}: ${key}`);
    }
  }
});
