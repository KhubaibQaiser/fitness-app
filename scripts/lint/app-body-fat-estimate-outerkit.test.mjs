import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../packages/app');
const eslint = new ESLint({ cwd });
const folder = 'src/components/body-fat-estimate';
const strictRule = '@typescript-eslint/no-unsafe-type-assertion';
const boundaryRule = 'boundaries/dependencies';

void test('strict Outerkit is scoped to the body-fat estimate folder', async () => {
  const neighbor = await eslint.calculateConfigForFile('src/components/route-fallback.tsx');
  assert.equal(neighbor.rules[strictRule], undefined);
  assert.notEqual(neighbor.linterOptions.noInlineConfig, true);
  assert.equal(neighbor.rules[boundaryRule]?.[0], 2);

  const reports = await eslint.lintFiles(folder);
  assert.ok(reports.length >= 4);
  for (const report of reports) {
    const file = path.relative(cwd, report.filePath);
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    assert.deepEqual(config.rules[boundaryRule], neighbor.rules[boundaryRule], file);
    assert.deepEqual(report.messages, [], file);
  }
});
