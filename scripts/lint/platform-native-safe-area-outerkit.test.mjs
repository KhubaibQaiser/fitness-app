import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const repo = path.resolve(import.meta.dirname, '../..');
const cwd = path.join(repo, 'packages/platform');
const eslint = new ESLint({ cwd });
const strictRule = 'outerkit/no-unnamed-effect';

void test('strict Outerkit covers the native safe-area adapter and its test', async () => {
  const neighbor = await eslint.calculateConfigForFile('src/safe-area.ts');
  assert.equal(neighbor.rules[strictRule], undefined);
  assert.notEqual(neighbor.linterOptions.noInlineConfig, true);

  for (const file of ['src/safe-area.native.ts', 'src/safe-area.native.test.ts']) {
    const exactPath = `packages/platform/${file}`;
    assert.ok(
      rootConfig.some(
        (config) => config.files?.flat().includes(exactPath) && config.rules?.[strictRule],
      ),
      exactPath,
    );
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.rules['@typescript-eslint/no-unsafe-type-assertion']?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    for (const rule of ['boundaries/dependencies', 'no-restricted-globals']) {
      assert.equal(config.rules[rule]?.[0], 2, file);
      assert.deepEqual(config.rules[rule], neighbor.rules[rule], file);
    }
    for (const key of ['boundaries/root-path', 'boundaries/include', 'boundaries/elements']) {
      assert.deepEqual(config.settings[key], neighbor.settings[key], `${file}: ${key}`);
    }
  }
});
