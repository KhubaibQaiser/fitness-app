// The strict-scope tests check config only; `pnpm lint` lints the files. A strict path whose file was
// renamed or deleted would drop the new file out of strict lint without failing either one.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import rootConfig from '../../eslint.config.mjs';

const repo = path.resolve(import.meta.dirname, '../..');

void test('every strict Outerkit path in the root config exists', () => {
  const strict = rootConfig.filter((config) => config.rules?.['outerkit/no-unnamed-effect']);
  assert.ok(strict.length > 0);
  for (const { basePath = '', files } of strict) {
    // Each entry pairs a scope with Outerkit's own extension pattern. A scope is a file or `folder/**`.
    for (const [scope] of files) {
      const target = scope.replace(/\/\*\*$/, '').replaceAll('\\', '');
      assert.ok(existsSync(path.join(repo, basePath, target)), path.join(basePath, scope));
    }
  }
});
