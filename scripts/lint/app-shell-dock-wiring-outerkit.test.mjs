import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../packages/app');
const eslint = new ESLint({ cwd });
const folder = 'src/features/shell';
const strictRule = 'outerkit/no-unnamed-effect';
const boundary = 'boundaries/dependencies';

void test('the Shell dock wiring and navigation tests use strict lint', async () => {
  const siblingPath = `${folder}/pinned-sticky-header.native.ts`;
  assert.ok(existsSync(path.join(cwd, siblingPath)), siblingPath);
  const sibling = await eslint.calculateConfigForFile(siblingPath);
  assert.equal(sibling.rules[boundary]?.[0], 2, siblingPath);
  assert.equal(sibling.rules[strictRule], undefined, siblingPath);

  const dockPath = 'src/glass-deck/gd-dock/gd-dock.tsx';
  assert.ok(existsSync(path.join(cwd, dockPath)), dockPath);
  const dock = await eslint.calculateConfigForFile(dockPath);
  assert.equal(dock.rules[strictRule], undefined, dockPath);
  assert.deepEqual(dock.rules[boundary], sibling.rules[boundary], dockPath);

  for (const name of [
    'use-shell-nav.ts',
    'use-shell-nav.test.tsx',
    'shell-frame/components/shell-dock.tsx',
    'use-shell-ready.ts',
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
