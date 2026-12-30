import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../packages/app');
const eslint = new ESLint({ cwd });
const folder = 'src/glass-deck';
const strictRule = 'outerkit/no-unnamed-effect';
const boundary = 'boundaries/dependencies';

void test('the Glass Deck Screen Scroll web CSS and its tests use strict lint', async () => {
  const rendererPath = `${folder}/gd-screen-scroll/gd-screen-scroll.tsx`;
  assert.ok(existsSync(path.join(cwd, rendererPath)), rendererPath);
  const renderer = await eslint.calculateConfigForFile(rendererPath);
  assert.equal(renderer.rules[boundary]?.[0], 2, rendererPath);
  assert.equal(renderer.rules[strictRule], undefined, rendererPath);

  for (const name of [
    'gd-screen-scroll/gd-screen-scroll-web-css.ts',
    'gd-screen-scroll/gd-screen-scroll.test.ts',
  ]) {
    const file = `${folder}/${name}`;
    assert.ok(existsSync(path.join(cwd, file)), file);
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    assert.deepEqual(config.rules[boundary], renderer.rules[boundary], file);
    assert.deepEqual(
      config.rules['no-restricted-syntax'],
      renderer.rules['no-restricted-syntax'],
      file,
    );
  }
});
