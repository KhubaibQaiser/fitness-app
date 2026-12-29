import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const repo = path.resolve(import.meta.dirname, '../..');
const scopes = [
  {
    workspace: 'packages/ui',
    scope: 'src/components/pace-slider/**',
    files: [
      'src/components/pace-slider/components/pace-message-line.tsx',
      'src/components/pace-slider/components/pace-track.tsx',
      'src/components/pace-slider/pace-floor.test.ts',
      'src/components/pace-slider/pace-floor.ts',
      'src/components/pace-slider/pace-slider-math.test.ts',
      'src/components/pace-slider/pace-slider-math.ts',
      'src/components/pace-slider/pace-slider.tsx',
      'src/components/pace-slider/use-pace-slider.ts',
    ],
    neighbor: 'src/components/use-focus-chain.tsx',
  },
  {
    workspace: 'apps/web',
    files: ['components/pace-slider-lifecycle.test.tsx'],
    neighbor: 'components/meal-instructions-screen.test.tsx',
  },
];
const strictRule = '@typescript-eslint/no-unsafe-type-assertion';
const boundaryRule = 'boundaries/dependencies';

for (const { workspace, scope, files, neighbor } of scopes) {
  const cwd = path.join(repo, workspace);
  const eslint = new ESLint({ cwd });

  void test(`strict Outerkit covers the exact form control files in ${workspace}`, async () => {
    const outside = await eslint.calculateConfigForFile(neighbor);
    assert.equal(outside.rules[strictRule], undefined, neighbor);
    assert.notEqual(outside.linterOptions.noInlineConfig, true, neighbor);
    assert.equal(outside.rules[boundaryRule]?.[0], 2, neighbor);

    for (const file of files) {
      const exactPath = `${workspace}/${scope ?? file}`;
      assert.ok(
        rootConfig.some(
          (config) => config.files?.flat().includes(exactPath) && config.rules?.[strictRule],
        ),
        exactPath,
      );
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
