import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = path.resolve(import.meta.dirname, '../../packages/app');
const eslint = new ESLint({ cwd });
const folder = 'src/features/task-form';
const strictRule = 'outerkit/no-unnamed-effect';
const boundary = 'boundaries/dependencies';

void test('the shared Task Form presentation and support use strict lint', async () => {
  const siblingPath = `${folder}/task-form-web-css.ts`;
  assert.ok(existsSync(path.join(cwd, siblingPath)), siblingPath);
  const sibling = await eslint.calculateConfigForFile(siblingPath);
  assert.equal(sibling.rules[boundary]?.[0], 2, siblingPath);
  assert.equal(sibling.rules[strictRule], undefined, siblingPath);
  const savePath = `${folder}/use-task-form-save.ts`;
  assert.ok(existsSync(path.join(cwd, savePath)), savePath);
  const save = await eslint.calculateConfigForFile(savePath);
  assert.equal(save.rules[strictRule], undefined, savePath);

  const files = [
    'components/task-form-alert.tsx',
    'components/task-form-banners.tsx',
    'components/task-form-buttons.tsx',
    'components/task-form-content.tsx',
    'components/task-form-frame.tsx',
    'task-form-leaving.ts',
    'task-form-page.tsx',
    'components/task-form-panel.tsx',
    'task-form-send.ts',
    'task-form-types.ts',
    'task-form-unanswered.test.ts',
    'task-form-unanswered.ts',
    'use-task-form-alert.ts',
    'use-task-form-banners.ts',
    'use-task-form-retry-focus.ts',
    'use-task-form.ts',
  ];
  for (const name of files) {
    const file = `${folder}/${name}`;
    assert.ok(existsSync(path.join(cwd, file)), file);
    const config = await eslint.calculateConfigForFile(file);
    assert.equal(config.rules[strictRule]?.[0], 2, file);
    assert.equal(config.linterOptions.noInlineConfig, true, file);
    assert.deepEqual(config.rules[boundary], sibling.rules[boundary], file);
    assert.deepEqual(
      config.rules['no-restricted-syntax'],
      sibling.rules['no-restricted-syntax'],
      file,
    );
  }
});
