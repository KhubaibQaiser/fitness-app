import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../packages/app');
const eslint = new ESLint({ cwd });
const folder = 'src/features/clients';
const strictRule = 'outerkit/no-unnamed-effect';
const boundary = 'boundaries/dependencies';

void test('the Clients focus-ring stylesheet and platform adapters use strict lint', async () => {
  const siblingPath = `${folder}/components/clients-column.tsx`;
  assert.ok(existsSync(path.join(cwd, siblingPath)), siblingPath);
  const sibling = await eslint.calculateConfigForFile(siblingPath);
  assert.equal(sibling.rules[boundary]?.[0], 2, siblingPath);
  assert.equal(sibling.rules[strictRule], undefined, siblingPath);

  const keysPath = `${folder}/use-clients-keys.ts`;
  assert.ok(existsSync(path.join(cwd, keysPath)), keysPath);
  const keys = await eslint.calculateConfigForFile(keysPath);
  assert.equal(keys.rules[strictRule], undefined, keysPath);
  assert.deepEqual(keys.rules[boundary], sibling.rules[boundary], keysPath);

  for (const name of [
    'clients-web-css.ts',
    'clients-web-css.test.ts',
    'components/clients-web-style/clients-web-style.tsx',
    'components/clients-web-style/clients-web-style.native.tsx',
    'components/clients-web-style/clients-web-style.native-parity.test.ts',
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
