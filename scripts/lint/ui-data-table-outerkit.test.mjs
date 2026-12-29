import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const scopes = [
  ['packages/ui', 'src/components/data-table/data-table.tsx', 'src/components/use-focus-chain.tsx'],
  ['apps/web', 'components/data-table-row-press.test.tsx', 'components/kit-forms.test.tsx'],
];
const strictRule = '@typescript-eslint/no-unsafe-type-assertion';
const boundaries = 'boundaries/dependencies';

for (const [workspace, file, neighbor] of scopes) {
  void test(`strict Outerkit covers the data table scope in ${workspace}`, async () => {
    const exactPath = `${workspace}/${file}`;
    assert.ok(
      rootConfig.some(
        (config) => config.files?.flat().includes(exactPath) && config.rules?.[strictRule],
      ),
      exactPath,
    );
    const cwd = path.resolve(import.meta.dirname, '../..', workspace);
    const eslint = new ESLint({ cwd });
    const config = await eslint.calculateConfigForFile(file);
    const outside = await eslint.calculateConfigForFile(neighbor);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    assert.equal(outside.rules[strictRule], undefined, neighbor);
    assert.notEqual(outside.linterOptions.noInlineConfig, true, neighbor);
    assert.equal(outside.rules[boundaries]?.[0], 2, neighbor);
    assert.deepEqual(config.rules[boundaries], outside.rules[boundaries], file);
    for (const key of ['boundaries/root-path', 'boundaries/include', 'boundaries/elements']) {
      assert.deepEqual(config.settings[key], outside.settings[key], `${file} (${key})`);
    }
  });
}
