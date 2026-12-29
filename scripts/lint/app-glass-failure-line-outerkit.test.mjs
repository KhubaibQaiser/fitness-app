import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../packages/app');
const eslint = new ESLint({ cwd });
const folder = 'src/glass-deck/gd-failure-line';
const strictRule = 'outerkit/no-unnamed-effect';
const boundaryRule = 'boundaries/dependencies';

void test('strict Outerkit is scoped to the Glass Deck failure line', async () => {
  const neighbor = await eslint.calculateConfigForFile('src/glass-deck/gd-field-message.tsx');
  assert.equal(neighbor.rules[strictRule], undefined);
  assert.notEqual(neighbor.linterOptions.noInlineConfig, true);
  assert.equal(neighbor.rules[boundaryRule]?.[0], 2);

  const reports = await eslint.lintFiles(folder);
  assert.ok(reports.length >= 3);
  for (const report of reports) {
    const file = path.relative(cwd, report.filePath);
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    assert.deepEqual(config.rules[boundaryRule], neighbor.rules[boundaryRule], file);
    assert.deepEqual(report.messages, [], file);
  }
});
