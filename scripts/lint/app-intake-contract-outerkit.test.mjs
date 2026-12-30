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

void test('App Intake and client record contracts use strict lint', async () => {
  const entryPath = `${folder}/index.ts`;
  assert.ok(existsSync(path.join(cwd, entryPath)), entryPath);
  const entry = await eslint.calculateConfigForFile(entryPath);
  assert.equal(entry.rules[boundary]?.[0], 2, entryPath);
  assert.equal(entry.rules[strictRule], undefined, entryPath);

  for (const name of ['birth-date.test.ts', 'collect-signature.test.ts', 'intake-drafts.test.ts']) {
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
