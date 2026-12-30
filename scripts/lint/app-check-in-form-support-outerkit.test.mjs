import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../packages/app');
const eslint = new ESLint({ cwd });
const folder = 'src/features/check-in-deck';
const strictRule = 'outerkit/no-unnamed-effect';
const boundary = 'boundaries/dependencies';

void test('web Check-In form presentation and support use strict lint', async () => {
  const siblingPath = `${folder}/check-in-web-css.ts`;
  assert.ok(existsSync(path.join(cwd, siblingPath)), siblingPath);
  const sibling = await eslint.calculateConfigForFile(siblingPath);
  assert.equal(sibling.rules[boundary]?.[0], 2, siblingPath);
  assert.equal(sibling.rules[strictRule], undefined, siblingPath);

  const files = [
    'components/check-in-adherence-well.tsx',
    'check-in-fields.test.ts',
    'check-in-fields.ts',
    'components/check-in-form-body.tsx',
    'components/check-in-more-well.tsx',
    'components/check-in-notes-well.tsx',
    'components/check-in-opt-field.tsx',
    'components/check-in-sky.tsx',
    'check-in-web-css.test.ts',
    'components/check-in-weight-well.tsx',
    'components/check-in-words.tsx',
    'use-check-in-bar-leave.ts',
    'use-check-in-offline-line.ts',
    'use-check-in-stops.ts',
    'use-screen-timeouts.ts',
  ];
  for (const name of files) {
    const file = `${folder}/${name}`;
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
