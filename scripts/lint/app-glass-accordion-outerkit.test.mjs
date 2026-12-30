import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const workspace = 'packages/app';
const cwd = path.resolve(import.meta.dirname, '../..', workspace);
const eslint = new ESLint({ cwd });
const folder = 'src/glass-deck/gd-accordion';
const strictRule = 'outerkit/no-unnamed-effect';
const boundary = 'boundaries/dependencies';

const webFiles = [
  'gd-accordion-keys.test.ts',
  'gd-accordion-keys.ts',
  'gd-accordion-web-css.ts',
  'gd-accordion.tsx',
  'use-gd-accordion.ts',
];

void test('the existing web accordion uses strict lint', async () => {
  const heldPath = `${folder}/use-gd-accordion-item.native.ts`;
  assert.ok(existsSync(path.join(cwd, heldPath)), heldPath);
  const held = await eslint.calculateConfigForFile(heldPath);
  assert.equal(held.rules[boundary]?.[0], 2, heldPath);
  assert.equal(held.rules[strictRule], undefined, heldPath);

  for (const name of webFiles) {
    const file = `${folder}/${name}`;
    assert.ok(existsSync(path.join(cwd, file)), file);
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    assert.deepEqual(config.rules[boundary], held.rules[boundary], file);
    assert.deepEqual(
      config.rules['no-restricted-syntax'],
      held.rules['no-restricted-syntax'],
      file,
    );
    const scope = `${workspace}/${file}`;
    assert.ok(
      rootConfig.some((entry) => entry.files?.flat().includes(scope) && entry.rules?.[strictRule]),
      scope,
    );
  }
});
