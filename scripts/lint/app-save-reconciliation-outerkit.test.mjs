import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../packages/app');
const eslint = new ESLint({ cwd });
const folder = 'src/api';
const strictRule = 'outerkit/no-unnamed-effect';
const boundary = 'boundaries/dependencies';

void test('shared save reconciliation and plan draft coverage use strict lint', async () => {
  const entryPath = `${folder}/index.ts`;
  assert.ok(existsSync(path.join(cwd, entryPath)), entryPath);
  const entry = await eslint.calculateConfigForFile(entryPath);
  assert.equal(entry.rules[boundary]?.[0], 2, entryPath);
  assert.equal(entry.rules[strictRule], undefined, entryPath);

  for (const name of ['failed-save.ts', 'plan-edits.test.ts']) {
    const file = `${folder}/${name}`;
    assert.ok(existsSync(path.join(cwd, file)), file);
    const outside = await eslint.calculateConfigForFile(file);
    assert.equal(outside.rules[strictRule], undefined, file);
    assert.notEqual(outside.linterOptions.noInlineConfig, true, file);
  }

  for (const name of [
    'generate-plan.test.ts',
    'lost-save.test.ts',
    'lost-save.ts',
    'new-draft.test.ts',
  ]) {
    const file = `${folder}/${name}`;
    assert.ok(existsSync(path.join(cwd, file)), file);
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    assert.deepEqual(config.rules[boundary], entry.rules[boundary], file);
    assert.deepEqual(
      config.rules['no-restricted-syntax'],
      entry.rules['no-restricted-syntax'],
      file,
    );
  }
});
