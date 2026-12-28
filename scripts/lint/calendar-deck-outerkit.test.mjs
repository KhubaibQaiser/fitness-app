import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../packages/ui');
const eslint = new ESLint({ cwd });
const rule = 'outerkit/no-unnamed-effect';
const deck = 'src/components/calendar-deck';

void test('calendar deck opts into strict Outerkit from the UI workspace', async () => {
  const [calendar, sibling, nestedSibling] = await Promise.all([
    eslint.calculateConfigForFile(`${deck}/calendar-deck.tsx`),
    eslint.calculateConfigForFile('src/components/calendar-math.ts'),
    eslint.calculateConfigForFile('src/components/toast/toast-button.tsx'),
  ]);
  assert.equal(calendar.rules[rule]?.[0], 2);
  assert.equal(calendar.linterOptions.noInlineConfig, true);
  for (const config of [sibling, nestedSibling]) {
    assert.equal(config.rules[rule], undefined);
    assert.notEqual(config.linterOptions.noInlineConfig, true);
  }
  for (const id of ['boundaries/dependencies', 'no-restricted-globals', 'no-restricted-syntax']) {
    assert.equal(calendar.rules[id]?.[0], 2);
    assert.deepEqual(calendar.rules[id], nestedSibling.rules[id]);
  }
  for (const key of ['boundaries/root-path', 'boundaries/include', 'boundaries/elements']) {
    assert.deepEqual(calendar.settings[key], nestedSibling.settings[key]);
  }
});

void test('calendar deck hooks name their effects under the workspace config', async () => {
  const hooks = [
    'use-calendar-deck.ts',
    'use-calendar-disc.ts',
    'use-calendar-swap.ts',
    'use-deck-date-field.ts',
  ].map((name) => `${deck}/${name}`);
  const reports = await eslint.lintFiles(hooks);
  assert.equal(reports.length, hooks.length);
  for (const report of reports) {
    assert.deepEqual(report.messages, [], path.relative(cwd, report.filePath));
  }
});
