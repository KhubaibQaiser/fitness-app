import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../packages/app');
const eslint = new ESLint({ cwd });
const strictRule = 'outerkit/no-unnamed-effect';
const boundaryRule = 'boundaries/dependencies';

void test('strict Outerkit covers Today Deck detail, header, rail and loading presentation and preserves app boundaries', async () => {
  const neighbor = await eslint.calculateConfigForFile(
    'src/features/today-deck/today-deck-layout.ts',
  );
  assert.equal(neighbor.rules[strictRule], undefined);
  assert.equal(neighbor.rules[boundaryRule]?.[0], 2);

  for (const entry of [
    'today-desktop.tsx',
    'today-detail.tsx',
    'today-filters.tsx',
    'today-header.test.ts',
    'today-header.tsx',
    'today-rail-row.tsx',
    'today-rail.tsx',
    'today-skeleton-back.tsx',
    'today-week-in.tsx',
    'today-weigh-in-row.tsx',
    'today-well-heading.tsx',
    'today-wells.tsx',
    'use-detail-swap.test.ts',
    'use-detail-swap.ts',
    'use-fade-in.ts',
    'use-load-phase.ts',
    'use-today-rail.ts',
    'use-today-wells.test.ts',
    'use-today-wells.ts',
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
