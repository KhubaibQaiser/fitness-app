import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../apps/web');
const eslint = new ESLint({ cwd });
const clients = 'app/(coach)/(viewport)/clients';
const strictRule = 'outerkit/no-unnamed-effect';
const boundaryRule = 'boundaries/dependencies';
const defaultExportRule = 'import-x/no-default-export';

void test('strict Outerkit covers the Clients route tree and preserves Next.js defaults', async () => {
  const neighbor = await eslint.calculateConfigForFile('app/dev/calendar/page.tsx');
  assert.equal(neighbor.rules[strictRule], undefined);
  assert.equal(neighbor.rules[boundaryRule]?.[0], 2);

  for (const route of [
    'layout.tsx',
    '(roster)/page.tsx',
    '[clientId]/plan/loading.tsx',
    '[clientId]/check-ins/[checkInId]/page.tsx',
    'new/page.tsx',
  ]) {
    const file = `${clients}/${route}`;
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    assert.equal(config.rules[defaultExportRule], undefined, file);
    assert.deepEqual(config.rules[boundaryRule], neighbor.rules[boundaryRule], file);
  }

  const adapter = await eslint.calculateConfigForFile(`${clients}/clients-url-deck.tsx`);
  assert.equal(adapter.rules[strictRule]?.[0], 2);
  assert.equal(adapter.rules[defaultExportRule]?.[0], 2);
});
