import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../packages/app');
const eslint = new ESLint({ cwd });
const strictRule = 'outerkit/no-unnamed-effect';
const boundaryRule = 'boundaries/dependencies';

void test('strict Outerkit covers the Plan stamp hook and its lifecycle tests and preserves app boundaries', async () => {
  const neighbor = await eslint.calculateConfigForFile('src/features/plan-deck/use-plan-deck.ts');
  assert.equal(neighbor.rules[strictRule], undefined);
  assert.equal(neighbor.rules[boundaryRule]?.[0], 2);

  for (const entry of ['use-plan-deck-stamp.ts', 'use-plan-deck-stamp.test.ts']) {
    const file = `src/features/plan-deck/${entry}`;
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    assert.deepEqual(config.rules[boundaryRule], neighbor.rules[boundaryRule], file);
    for (const key of ['boundaries/root-path', 'boundaries/include', 'boundaries/elements']) {
      assert.deepEqual(config.settings[key], neighbor.settings[key], `${file}: ${key}`);
    }
  }
});
