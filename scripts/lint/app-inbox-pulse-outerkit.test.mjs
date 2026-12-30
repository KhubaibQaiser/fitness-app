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

void test('Inbox pulse scheduling, cache updates and foreground adapters use strict lint', async () => {
  const siblingPath = `${folder}/index.ts`;
  assert.ok(existsSync(path.join(cwd, siblingPath)), siblingPath);
  const sibling = await eslint.calculateConfigForFile(siblingPath);
  assert.equal(sibling.rules[boundary]?.[0], 2, siblingPath);
  assert.equal(sibling.rules[strictRule], undefined, siblingPath);

  for (const name of [
    'notification-marks.test.ts',
    'notification-marks.ts',
    'pulse.test.ts',
    'pulse.ts',
    'use-foreground.native.ts',
    'use-foreground.ts',
    'use-pulse.ts',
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
