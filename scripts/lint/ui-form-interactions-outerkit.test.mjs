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
      'src/components/use-native-confirm.ts',
      'src/components/use-native-signature.native.ts',
      'src/components/use-signature-canvas.ts',
    ],
    neighbor: 'src/components/use-focus-chain.tsx',
  },
  {
    workspace: 'apps/web',
    files: ['components/signature-canvas.test.tsx'],
    neighbor: 'components/kit-forms.test.tsx',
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

  void test(`the form interaction files in ${workspace} pass strict lint`, async () => {
    const reports = await eslint.lintFiles(files);
    assert.deepEqual(
      reports.map((report) => path.relative(cwd, report.filePath)).sort(),
      files.toSorted(),
    );
    for (const report of reports) {
      assert.deepEqual(report.messages, [], path.relative(cwd, report.filePath));
    }
  });
}
