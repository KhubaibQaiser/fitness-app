import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../packages/app');
const eslint = new ESLint({ cwd });

void test('strict Outerkit rules apply only to the guides pilot from the app workspace', async () => {
  const rule = 'outerkit/no-unnamed-effect';
  const [pilot, otherFeature] = await Promise.all([
    eslint.calculateConfigForFile('src/features/guides-deck/use-guide-page.ts'),
    eslint.calculateConfigForFile('src/features/today-deck/use-today-deck.ts'),
  ]);
  assert.equal(pilot.rules[rule]?.[0], 2);
  assert.equal(pilot.linterOptions.noInlineConfig, true);
  assert.equal(otherFeature.rules[rule], undefined);
  assert.notEqual(otherFeature.linterOptions.noInlineConfig, true);
  assert.deepEqual(
    pilot.rules['boundaries/dependencies'],
    otherFeature.rules['boundaries/dependencies'],
  );
});
