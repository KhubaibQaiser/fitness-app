import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const boundaryRule = 'boundaries/dependencies';
const packageRules = [boundaryRule, 'no-restricted-globals', 'no-restricted-syntax'];
const scopes = [
  {
    workspace: 'packages/app',
    files: ['src/glass-deck/gd-search-well/components/gd-search-clear/gd-search-clear.tsx'],
    neighbor: 'src/glass-deck/gd-search-well/gd-search-well.tsx',
    sharedRules: packageRules,
  },
  {
    workspace: 'packages/ui',
    files: ['src/glass-deck/gd-search-web-css.ts', 'src/glass-deck/gd-search-web-css.test.ts'],
    neighbor: 'src/glass-deck/gd-form-web-css.ts',
    sharedRules: packageRules,
  },
  {
    workspace: 'apps/web',
    files: ['components/gd-search-clear.test.tsx'],
    neighbor: 'components/meal-instructions-screen.test.tsx',
    sharedRules: [boundaryRule],
  },
];
const strictRule = '@typescript-eslint/no-unsafe-type-assertion';

for (const { workspace, files, neighbor, sharedRules } of scopes) {
  void test(`strict Outerkit covers the Glass Deck web search clear in ${workspace}`, async () => {
    const cwd = path.resolve(import.meta.dirname, '../..', workspace);
    const eslint = new ESLint({ cwd });
    const outside = await eslint.calculateConfigForFile(neighbor);
    assert.equal(outside.rules[strictRule], undefined, neighbor);
    assert.notEqual(outside.linterOptions.noInlineConfig, true, neighbor);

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
      for (const rule of sharedRules) {
        assert.equal(config.rules[rule]?.[0], 2, file);
        assert.deepEqual(config.rules[rule], outside.rules[rule], file);
      }
      for (const key of ['boundaries/root-path', 'boundaries/include', 'boundaries/elements']) {
        assert.deepEqual(config.settings[key], outside.settings[key], `${file} (${key})`);
      }
    }
  });
}
