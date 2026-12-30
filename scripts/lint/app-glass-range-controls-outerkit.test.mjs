import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const workspace = 'packages/app';
const cwd = path.resolve(import.meta.dirname, '../..', workspace);
const eslint = new ESLint({ cwd });
const strictRule = 'outerkit/no-unnamed-effect';
const boundary = 'boundaries/dependencies';
const slider = 'src/glass-deck/gd-slider';
const stops = 'src/glass-deck/gd-stops';

const webSliderFiles = [
  'gd-slider-maths.test.ts',
  'gd-slider-maths.ts',
  'gd-slider-web-css.ts',
  'gd-slider.tsx',
  'use-gd-slider.ts',
];
const stopsFiles = ['gd-stops-web-css.ts', 'gd-stops.tsx', 'use-gd-stops.ts'];

void test('discrete stops and the existing web slider use strict lint', async () => {
  const sheet = 'src/glass-deck/gd-sheet/gd-sheet.tsx';
  assert.ok(existsSync(path.join(cwd, sheet)), sheet);
  const sibling = await eslint.calculateConfigForFile(sheet);
  assert.equal(sibling.rules[boundary]?.[0], 2, sheet);
  assert.equal(sibling.rules[strictRule], undefined, sheet);

  for (const name of webSliderFiles) {
    const scope = `${workspace}/${slider}/${name}`;
    assert.ok(
      rootConfig.some((entry) => entry.files?.flat().includes(scope) && entry.rules?.[strictRule]),
      scope,
    );
  }
  for (const file of [
    ...webSliderFiles.map((name) => `${slider}/${name}`),
    ...stopsFiles.map((name) => `${stops}/${name}`),
  ]) {
    assert.ok(existsSync(path.join(cwd, file)), file);
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    assert.deepEqual(config.rules[boundary], sibling.rules[boundary], file);
    assert.deepEqual(
      config.rules['no-restricted-syntax'],
      sibling.rules['no-restricted-syntax'],
      file,
    );
  }
});
