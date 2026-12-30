import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../packages/app');
const eslint = new ESLint({ cwd });
const strictRule = 'outerkit/no-unnamed-effect';
const boundary = 'boundaries/dependencies';

void test('the auth theme toggle and web icon button use strict lint', async () => {
  const siblingPath = 'src/features/auth/auth-spec.ts';
  assert.ok(existsSync(path.join(cwd, siblingPath)), siblingPath);
  const sibling = await eslint.calculateConfigForFile(siblingPath);
  assert.equal(sibling.rules[boundary]?.[0], 2, siblingPath);
  assert.equal(sibling.rules[strictRule], undefined, siblingPath);

  const files = [
    'src/features/auth/auth-theme-spec.test.ts',
    'src/features/auth/auth-theme-spec.ts',
    'src/features/auth/auth-theme-toggle-mount.test.ts',
    'src/features/auth/components/auth-theme-toggle.tsx',
    'src/features/auth/use-auth-theme-toggle.ts',
    'src/glass-deck/gd-icon-button.tsx',
  ];
  for (const file of files) {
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
