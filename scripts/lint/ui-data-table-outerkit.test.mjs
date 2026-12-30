import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const uiScope = 'src/components/data-table';
const webTest = 'components/data-table-row-press.test.tsx';
const scopes = [
  {
    workspace: 'packages/ui',
    pattern: `${uiScope}/**`,
    files: ['data-table.tsx', 'data-table-model.ts', 'data-table-model.test.ts'].map(
      (name) => `${uiScope}/${name}`,
    ),
    neighbor: 'src/components/use-focus-chain.tsx',
  },
  {
    workspace: 'apps/web',
    pattern: webTest,
    files: [webTest],
    neighbor: 'components/meal-instructions-screen.test.tsx',
  },
];
const strictRule = '@typescript-eslint/no-unsafe-type-assertion';
const boundaryRule = 'boundaries/dependencies';

for (const { workspace, pattern, files, neighbor } of scopes) {
  void test(`strict Outerkit covers the data table scope in ${workspace}`, async () => {
    const scope = `${workspace}/${pattern}`;
    assert.ok(
      rootConfig.some(
        (config) => config.files?.flat().includes(scope) && config.rules?.[strictRule],
      ),
      scope,
    );
    const cwd = path.resolve(import.meta.dirname, '../..', workspace);
    const eslint = new ESLint({ cwd });
    const outside = await eslint.calculateConfigForFile(neighbor);
    assert.equal(outside.rules[strictRule], undefined, neighbor);
    assert.notEqual(outside.linterOptions.noInlineConfig, true, neighbor);
    assert.equal(outside.rules[boundaryRule]?.[0], 2, neighbor);

    for (const file of files) {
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
