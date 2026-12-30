import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const repo = path.resolve(import.meta.dirname, '../..');
const cwd = path.join(repo, 'packages/platform');
const eslint = new ESLint({ cwd });
const files = [
  'src/blur-demo-backdrop.tsx',
  'src/blur-demo-chrome.tsx',
  'src/blur-demo-overlay.tsx',
  'src/blur-demo-state.ts',
  'src/blur-demo.tsx',
  'src/blur-ios-material.ts',
  'src/blur-look.ts',
  'src/blur-surface.ios.test.ts',
  'src/blur-surface.ios.tsx',
  'src/blur-surface.test.ts',
  'src/blur-surface.tsx',
  'src/blur-target.test.ts',
  'src/blur-target.tsx',
  'src/glass-deck-surface.ios.tsx',
  'src/glass-deck-surface.tsx',
];
const strictRule = 'outerkit/no-unnamed-effect';

void test('strict Outerkit covers the web and iOS blur and glass surface files', async () => {
  const outside = await eslint.calculateConfigForFile('src/safe-area.ts');
  assert.equal(outside.rules[strictRule], undefined);
  assert.notEqual(outside.linterOptions.noInlineConfig, true);

  for (const file of files) {
    const exactPath = `packages/platform/${file}`;
    assert.ok(
      rootConfig.some(
        (config) => config.files?.flat().includes(exactPath) && config.rules?.[strictRule],
      ),
      exactPath,
    );
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    for (const rule of ['boundaries/dependencies', 'no-restricted-globals']) {
      assert.equal(config.rules[rule]?.[0], 2, file);
      assert.deepEqual(config.rules[rule], outside.rules[rule], file);
    }
    assert.equal(config.settings['boundaries/root-path'], repo, file);
    for (const key of ['boundaries/include', 'boundaries/elements']) {
      assert.deepEqual(config.settings[key], outside.settings[key], file);
    }
  }
});
