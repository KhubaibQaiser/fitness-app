import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../packages/app');
const eslint = new ESLint({ cwd });
const strictRule = 'outerkit/no-unnamed-effect';
const boundaryRule = 'boundaries/dependencies';

void test('strict Outerkit covers the Today Deck card surfaces and browser card motion and preserves app boundaries', async () => {
  const neighbor = await eslint.calculateConfigForFile(
    'src/features/today-deck/today-deck-layout.ts',
  );
  assert.equal(neighbor.rules[strictRule], undefined);
  assert.equal(neighbor.rules[boundaryRule]?.[0], 2);

  for (const entry of [
    'today-actions.test.tsx',
    'today-actions.tsx',
    'today-card-back.test.ts',
    'today-card-back.tsx',
    'today-card-front.tsx',
    'today-card-registry.ts',
    'today-card-skeleton.tsx',
    'today-card.tsx',
    'today-done-stamp.tsx',
    'today-drag-stamp.tsx',
    'today-turn-button.tsx',
    'today-turn-ring.tsx',
    'today-turn-seat.tsx',
    'use-card-drag.ts',
    'use-card-keys.ts',
    'use-card-motion.ts',
  ]) {
    const file = `src/features/today-deck/${entry}`;
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    assert.deepEqual(config.rules[boundaryRule], neighbor.rules[boundaryRule], file);
    for (const key of ['boundaries/root-path', 'boundaries/include', 'boundaries/elements']) {
      assert.deepEqual(config.settings[key], neighbor.settings[key], `${file}: ${key}`);
    }
  }
});
