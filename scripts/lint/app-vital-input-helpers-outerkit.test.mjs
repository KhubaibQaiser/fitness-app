import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const cwd = path.resolve(import.meta.dirname, '../../packages/app');
const eslint = new ESLint({ cwd });
const files = [
  'age-on.ts',
  'bmi.ts',
  'goal-options.test.ts',
  'goal-options.ts',
  'height-schema.test.ts',
  'height-schema.ts',
  'height-units.test.ts',
  'height-units.ts',
  'low-target-weight.ts',
  'macro-split.ts',
  'pace-control.test.ts',
  'pace-control.ts',
  'typed-units.test.ts',
  'typed-units.ts',
  'unit-prefs.ts',
  'use-units-change.ts',
  'vital-reading.ts',
].map((file) => `src/lib/${file}`);
const strictRule = '@typescript-eslint/no-unsafe-type-assertion';

void test('strict Outerkit covers shared goal and vital input helpers', async () => {
  const neighbor = await eslint.calculateConfigForFile('src/lib/address-params.ts');
  assert.equal(neighbor.rules[strictRule], undefined);
  assert.notEqual(neighbor.linterOptions.noInlineConfig, true);

  for (const file of files) {
    const exactPath = `packages/app/${file}`;
    assert.ok(
      rootConfig.some(
        (config) => config.files?.flat().includes(exactPath) && config.rules?.[strictRule],
      ),
      exactPath,
    );
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    for (const rule of [
      'boundaries/dependencies',
      'no-restricted-globals',
      'no-restricted-syntax',
    ]) {
      assert.equal(config.rules[rule]?.[0], 2, file);
      assert.deepEqual(config.rules[rule], neighbor.rules[rule], file);
    }
    for (const key of ['boundaries/root-path', 'boundaries/include', 'boundaries/elements']) {
      assert.deepEqual(config.settings[key], neighbor.settings[key], `${file} (${key})`);
    }
  }
});
