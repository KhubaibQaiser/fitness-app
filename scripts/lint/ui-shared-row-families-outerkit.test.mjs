import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const cwd = path.resolve(import.meta.dirname, '../../packages/ui');
const eslint = new ESLint({ cwd });
const components = 'src/components';
const scopes = ['row-group/**', 'queue-row/**', 'list-row.tsx', 'notification-row.tsx'].map(
  (name) => `${components}/${name}`,
);
const files = [
  'list-row.tsx',
  'notification-row.tsx',
  'queue-row/queue-row.tsx',
  'queue-row/use-queue-row-fade.ts',
  'queue-row/use-queue-row-layout.ts',
  'row-group/row-group.tsx',
  'row-group/row-group.native.tsx',
  'row-group/components/group-card.tsx',
  'row-group/components/group-clip.tsx',
  'row-group/components/group-item.tsx',
  'row-group/components/group-line.tsx',
  'row-group/group-items.tsx',
].map((name) => `${components}/${name}`);
const neighbor = `${components}/row-styles.tsx`;
const strictRule = '@typescript-eslint/no-unsafe-type-assertion';
const sharedRules = ['boundaries/dependencies', 'no-restricted-globals', 'no-restricted-syntax'];

void test('strict Outerkit covers the shared row families', async () => {
  const outside = await eslint.calculateConfigForFile(neighbor);
  assert.equal(outside.rules[strictRule], undefined, neighbor);
  assert.notEqual(outside.linterOptions.noInlineConfig, true, neighbor);
  for (const scope of scopes) {
    const exactPath = `packages/ui/${scope}`;
    assert.ok(
      rootConfig.some(
        (config) => config.files?.flat().includes(exactPath) && config.rules?.[strictRule],
      ),
      exactPath,
    );
  }
  for (const file of files) {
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
