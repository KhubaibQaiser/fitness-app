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
    'components/today-actions/today-actions.test.tsx',
    'components/today-actions/today-actions.tsx',
    'components/today-card/components/today-card-back.test.ts',
    'components/today-card/components/today-card-back.tsx',
    'components/today-card/components/today-card-front.tsx',
    'today-card-registry.ts',
    'components/today-card/components/today-card-skeleton.tsx',
    'components/today-card/today-card.tsx',
    'components/today-done-stamp/today-done-stamp.tsx',
    'components/today-drag-stamp/today-drag-stamp.tsx',
    'components/today-turn-seat/components/today-turn-button.tsx',
    'components/today-turn-seat/components/today-turn-ring.tsx',
    'components/today-turn-seat/today-turn-seat.tsx',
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
