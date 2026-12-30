import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const repo = path.resolve(import.meta.dirname, '../..');
const cwd = path.join(repo, 'packages/app');
const eslint = new ESLint({ cwd });
const files = ['dates', 'pace', 'status'].flatMap((name) => [
  `src/lib/format/${name}.ts`,
  `src/lib/format/${name}.test.ts`,
]);
const strictRule = '@typescript-eslint/no-unsafe-type-assertion';
const boundaryRule = 'boundaries/dependencies';

void test('strict Outerkit covers the six date, pace, and status formatter files', async () => {
  const neighborFile = 'src/lib/phone.ts';
  assert.ok(existsSync(path.join(cwd, neighborFile)), neighborFile);
  const neighbor = await eslint.calculateConfigForFile(neighborFile);
  assert.equal(neighbor.rules[strictRule], undefined);
  assert.notEqual(neighbor.linterOptions.noInlineConfig, true);
  assert.equal(neighbor.rules[boundaryRule]?.[0], 2);

  const scope = 'packages/app/src/lib/format/**';
  assert.ok(
    rootConfig.some((config) => config.files?.flat().includes(scope) && config.rules?.[strictRule]),
    scope,
  );
  for (const file of files) {
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    assert.deepEqual(config.rules[boundaryRule], neighbor.rules[boundaryRule], file);
    assert.equal(config.settings['boundaries/root-path'], repo, file);
    for (const key of ['boundaries/include', 'boundaries/elements']) {
      assert.deepEqual(config.settings[key], neighbor.settings[key], file);
    }
  }
});
