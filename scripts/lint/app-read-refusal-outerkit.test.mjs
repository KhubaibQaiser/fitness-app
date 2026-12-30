import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../packages/app');
const eslint = new ESLint({ cwd });
const strictRule = 'outerkit/no-unnamed-effect';
const boundary = 'boundaries/dependencies';

void test('shared App read-refusal handling uses strict lint', async () => {
  const siblingPath = 'src/provider/failed-saves.ts';
  assert.ok(existsSync(path.join(cwd, siblingPath)), siblingPath);
  const sibling = await eslint.calculateConfigForFile(siblingPath);
  assert.equal(sibling.rules[boundary]?.[0], 2, siblingPath);
  assert.equal(sibling.rules[strictRule], undefined, siblingPath);

  const adjacentPath = 'src/lib/use-back-to-origin.native.ts';
  assert.ok(existsSync(path.join(cwd, adjacentPath)), adjacentPath);
  const adjacent = await eslint.calculateConfigForFile(adjacentPath);
  assert.equal(adjacent.rules[strictRule], undefined, adjacentPath);
  assert.notEqual(adjacent.linterOptions.noInlineConfig, true, adjacentPath);

  for (const file of ['src/lib/refused-reads.ts', 'src/lib/use-reads-failed.ts']) {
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
