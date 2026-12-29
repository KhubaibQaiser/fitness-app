import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const cwd = path.resolve(import.meta.dirname, '../../packages/app');
const eslint = new ESLint({ cwd });
const folder = 'src/features/client-journey';
const expectedGlob = 'packages/app/src/features/client-journey/**';
const strictRule = 'outerkit/no-unnamed-effect';

void test('strict Outerkit applies to Client Journey without expanding to Client Page', async () => {
  assert.ok(
    rootConfig.some(
      (config) => config.files?.flat().includes(expectedGlob) && config.rules?.[strictRule],
    ),
    expectedGlob,
  );

  const sibling = await eslint.calculateConfigForFile(
    'src/features/client-page/client-page-screen.tsx',
  );
  assert.equal(sibling.rules[strictRule], undefined);
  assert.notEqual(sibling.linterOptions.noInlineConfig, true);

  const reports = await eslint.lintFiles(folder);
  assert.ok(reports.length > 0);
  for (const report of reports) {
    const file = path.relative(cwd, report.filePath);
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    for (const rule of [
      'boundaries/dependencies',
      'no-restricted-imports',
      'no-restricted-syntax',
    ]) {
      assert.equal(config.rules[rule]?.[0], 2, file);
      assert.deepEqual(config.rules[rule], sibling.rules[rule], file);
    }
    assert.deepEqual(report.messages, [], file);
  }
});
