import assert from 'node:assert/strict';
import { globSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const cwd = path.resolve(import.meta.dirname, '../../packages/ui');
const eslint = new ESLint({ cwd });
const components = 'src/components';
const folder = `${components}/calendar-panel`;
const hook = `${components}/use-calendar.ts`;
const neighbor = `${components}/date-field/date-field.tsx`;
const strictRule = 'outerkit/no-unnamed-effect';
const sharedRules = ['boundaries/dependencies', 'no-restricted-globals', 'no-restricted-syntax'];

void test('strict Outerkit covers the calendar panel folder and its shared focus hook', async () => {
  for (const pattern of [`${folder}/**`, hook]) {
    const scope = `packages/ui/${pattern}`;
    assert.ok(
      rootConfig.some(
        (config) => config.files?.flat().includes(scope) && config.rules?.[strictRule],
      ),
      scope,
    );
  }
  const outside = await eslint.calculateConfigForFile(neighbor);
  assert.equal(outside.rules[strictRule], undefined, neighbor);
  assert.notEqual(outside.linterOptions.noInlineConfig, true, neighbor);

  const files = globSync(`${folder}/**/*.{ts,tsx}`, { cwd });
  assert.ok(files.includes(`${folder}/calendar-panel.tsx`));
  for (const file of [...files, hook]) {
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
