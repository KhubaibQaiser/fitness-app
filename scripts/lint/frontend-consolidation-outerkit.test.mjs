import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const root = path.resolve(import.meta.dirname, '../..');
const strictRule = 'outerkit/no-unnamed-effect';
const boundaryRule = 'boundaries/dependencies';

const scopes = {
  'apps/web': {
    files: ['components/error-reporting-wiring.test.tsx', 'lib/posthog-web/clean-web-event.ts'],
    neighbor: 'components/plan-waiting-changes.test.tsx',
  },
  'packages/app': {
    files: ['src/features/auth/session-ended.ts', 'src/features/shell/route-bar.tsx'],
    neighbor: 'src/features/shell/shell-frame/shell-frame.tsx',
  },
  'packages/ui': {
    files: ['src/icons.ts', 'src/tokens/brand-fill-text.test.ts'],
    neighbor: 'src/glass-deck/gd-text-props.ts',
  },
};

for (const [workspace, { files, neighbor }] of Object.entries(scopes)) {
  void test(`strict lint covers the consolidated files and preserves ${workspace} boundaries`, async () => {
    const eslint = new ESLint({ cwd: path.join(root, workspace) });
    const outside = await eslint.calculateConfigForFile(neighbor);
    assert.equal(outside.rules[strictRule], undefined, neighbor);
    assert.equal(outside.rules[boundaryRule]?.[0], 2, neighbor);
    for (const file of files) {
      const config = await eslint.calculateConfigForFile(file);
      assert.equal(config.rules[strictRule]?.[0], 2, file);
      assert.equal(config.linterOptions.noInlineConfig, true, file);
      assert.deepEqual(config.rules[boundaryRule], outside.rules[boundaryRule], file);
    }
  });
}
