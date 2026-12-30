import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const repo = path.resolve(import.meta.dirname, '../..');
const scopes = [
  {
    workspace: 'packages/ui',
    files: [
      'src/components/focus-trap.test.ts',
      'src/components/focus-trap.ts',
      'src/components/confirm-dialog/components/confirm-actions.tsx',
      'src/components/confirm-dialog/confirm-dialog-types.ts',
      'src/components/confirm-dialog/confirm-dialog.native.tsx',
      'src/components/confirm-dialog/confirm-dialog.tsx',
      'src/components/confirm-dialog/use-native-confirm.ts',
      'src/components/signature-pad/signature-controller.test.ts',
      'src/components/signature-pad/signature-controller.ts',
      'src/components/signature-pad/components/signature-frame.tsx',
      'src/components/signature-pad/signature-pad-types.ts',
      'src/components/signature-pad/signature-pad.native.tsx',
      'src/components/signature-pad/signature-pad.tsx',
      'src/components/signature-pad/signature-strokes.ts',
      'src/components/signature-pad/use-native-signature.native.ts',
      'src/components/signature-pad/use-signature-canvas.ts',
      'src/components/signature-pad/use-signature-colours.native.ts',
    ],
    neighbor: 'src/components/use-focus-chain.tsx',
  },
  {
    workspace: 'apps/web',
    files: ['components/signature-canvas.test.tsx'],
    neighbor: 'components/meal-instructions-screen.test.tsx',
  },
  {
    workspace: 'apps/mobile',
    files: ['src/__tests__/native-signature.test.tsx'],
    neighbor: 'src/__tests__/kit-forms-native.test.tsx',
  },
];
const strictRule = '@typescript-eslint/no-unsafe-type-assertion';
const boundaryRule = 'boundaries/dependencies';

for (const { workspace, files, neighbor } of scopes) {
  const cwd = path.join(repo, workspace);
  const eslint = new ESLint({ cwd });

  void test(`strict Outerkit covers the form interaction files in ${workspace}`, async () => {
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
