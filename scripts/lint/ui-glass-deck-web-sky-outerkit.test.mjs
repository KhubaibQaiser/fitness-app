import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const folder = 'src/glass-deck';
const scopes = [
  {
    workspace: 'packages/ui',
    files: [
      'sky/sky-hour-store.test.ts',
      'sky/sky-hour-store.ts',
      'sky/sky-web-css.test.ts',
      'sky/sky-web-css.ts',
      'sky/sky.tsx',
      'sky/use-sky-hour.ts',
    ].map((name) => `${folder}/${name}`),
    neighbor: `${folder}/gd-far-plate/gd-far-plate.tsx`,
  },
  {
    workspace: 'apps/web',
    files: ['components/gd-sky-hour.test.tsx', 'components/gd-sky-web-style.test.tsx'],
    neighbor: 'components/plan-waiting-changes.test.tsx',
  },
];
const strictRule = '@typescript-eslint/no-unsafe-type-assertion';
const boundaryRule = 'boundaries/dependencies';

for (const { workspace, files, neighbor } of scopes) {
  void test(`strict Outerkit covers the exact Glass Deck web sky paths in ${workspace}`, async () => {
    const cwd = path.resolve(import.meta.dirname, '../..', workspace);
    const eslint = new ESLint({ cwd });
    const outside = await eslint.calculateConfigForFile(neighbor);
    assert.equal(outside.rules[strictRule], undefined, neighbor);
    assert.notEqual(outside.linterOptions.noInlineConfig, true, neighbor);
    assert.equal(outside.rules[boundaryRule]?.[0], 2, neighbor);

    for (const file of files) {
      const exactPath = `${workspace}/${file}`;
      assert.ok(
        rootConfig.some(
          (config) => config.files?.flat().includes(exactPath) && config.rules?.[strictRule],
        ),
        exactPath,
      );
      const config = await eslint.calculateConfigForFile(file);
      assert.equal(config.rules[strictRule]?.[0], 2, file);
      assert.equal(config.linterOptions.noInlineConfig, true, file);
      assert.deepEqual(config.rules[boundaryRule], outside.rules[boundaryRule], file);
      for (const key of ['boundaries/root-path', 'boundaries/include', 'boundaries/elements']) {
        assert.deepEqual(config.settings[key], outside.settings[key], `${file} (${key})`);
      }
    }
  });
}
