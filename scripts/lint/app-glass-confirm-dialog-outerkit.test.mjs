import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const workspace = path.resolve(import.meta.dirname, '../../packages/app');
const eslint = new ESLint({ cwd: workspace });
const folder = 'src/glass-deck/gd-confirm-dialog';
const strictRule = 'outerkit/no-unnamed-effect';
const boundary = 'boundaries/dependencies';

void test('the Glass Deck confirmation dialog uses strict lint while the adjacent sheet keeps its configuration', async () => {
  const sheet = 'src/glass-deck/gd-sheet/gd-sheet.tsx';
  assert.ok(existsSync(path.join(workspace, sheet)), sheet);
  const adjacent = await eslint.calculateConfigForFile(sheet);
  assert.equal(adjacent.rules[strictRule], undefined, sheet);
  assert.notEqual(adjacent.linterOptions.noInlineConfig, true, sheet);
  assert.equal(adjacent.rules[boundary]?.[0], 2, sheet);

  for (const name of [
    'gd-confirm-dialog.tsx',
    'gd-confirm-dialog-web-css.ts',
    'use-gd-confirm-dialog.ts',
  ]) {
    const file = `${folder}/${name}`;
    assert.ok(existsSync(path.join(workspace, file)), file);
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    assert.deepEqual(config.rules[boundary], adjacent.rules[boundary], file);
    assert.deepEqual(
      config.rules['no-restricted-syntax'],
      adjacent.rules['no-restricted-syntax'],
      file,
    );
  }
});
