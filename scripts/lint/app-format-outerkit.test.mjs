import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const workspace = 'packages/app';
const cwd = path.resolve(import.meta.dirname, '../..', workspace);
const eslint = new ESLint({ cwd });
const folder = 'src/lib/format';
const strictRule = 'outerkit/no-unnamed-effect';
const boundary = 'boundaries/dependencies';

void test('the app formatter folder uses strict lint without an internal barrel', async () => {
  const formerBarrel = `${folder}/index.ts`;
  assert.equal(existsSync(path.join(cwd, formerBarrel)), false, formerBarrel);

  const siblingPath = 'src/lib/phone.ts';
  assert.ok(existsSync(path.join(cwd, siblingPath)), siblingPath);
  const sibling = await eslint.calculateConfigForFile(siblingPath);
  assert.equal(sibling.rules[boundary]?.[0], 2, siblingPath);
  assert.equal(sibling.rules[strictRule], undefined, siblingPath);

  const scope = `${workspace}/${folder}/**`;
  assert.ok(
    rootConfig.some((entry) => entry.files?.flat().includes(scope) && entry.rules?.[strictRule]),
    scope,
  );
  const files = readdirSync(path.join(cwd, folder)).filter((name) => name.endsWith('.ts'));
  assert.ok(files.includes('adherence.ts'));
  for (const name of files) {
    const file = `${folder}/${name}`;
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.rules['outerkit/no-barrel-index']?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    assert.deepEqual(config.rules[boundary], sibling.rules[boundary], file);
    assert.deepEqual(
      config.rules['no-restricted-syntax'],
      sibling.rules['no-restricted-syntax'],
      file,
    );
  }
});
