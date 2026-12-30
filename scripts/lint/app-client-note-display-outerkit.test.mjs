import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../packages/app');
const eslint = new ESLint({ cwd });
const folder = 'src/features/client-page';
const strictRule = 'outerkit/no-unnamed-effect';
const boundary = 'boundaries/dependencies';

void test('the Client Page note display and tests use strict lint', async () => {
  const siblingPath = `${folder}/client-page-note.ts`;
  assert.ok(existsSync(path.join(cwd, siblingPath)), siblingPath);
  const sibling = await eslint.calculateConfigForFile(siblingPath);
  assert.equal(sibling.rules[boundary]?.[0], 2, siblingPath);
  assert.equal(sibling.rules[strictRule], undefined, siblingPath);

  const sheetPath = `${folder}/components/client-page-notes/components/client-page-note-sheet.tsx`;
  assert.ok(existsSync(path.join(cwd, sheetPath)), sheetPath);
  const sheet = await eslint.calculateConfigForFile(sheetPath);
  assert.equal(sheet.rules[strictRule], undefined, sheetPath);
  assert.deepEqual(sheet.rules[boundary], sibling.rules[boundary], sheetPath);

  for (const name of [
    'use-client-page-note-body.ts',
    'components/client-page-notes/components/client-page-note-body.tsx',
    'components/client-page-notes/components/client-page-note-plain.tsx',
    'client-page-note.test.ts',
    'components/client-page-notes/components/client-page-note-body.test.tsx',
  ]) {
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
