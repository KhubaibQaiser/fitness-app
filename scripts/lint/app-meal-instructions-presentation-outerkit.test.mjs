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
    'components/meal-instructions-after.tsx',
    'components/meal-instructions-bar.tsx',
    'components/meal-instructions-chip.tsx',
    'meal-instructions-copy.test.ts',
    'meal-instructions-copy.ts',
    'components/meal-instructions-field.tsx',
    'components/meal-instructions-head.tsx',
    'components/meal-instructions-loading.tsx',
    'components/meal-instructions-message.tsx',
    'meal-instructions-page.tsx',
    'components/meal-instructions-pane.tsx',
    'meal-instructions-screen.tsx',
    'components/meal-instructions-sky.tsx',
    'components/meal-instructions-slot.tsx',
    'components/meal-instructions-tools.tsx',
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
