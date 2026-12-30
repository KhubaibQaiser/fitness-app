import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const workspace = 'packages/app';
const eslint = new ESLint({ cwd: path.resolve(import.meta.dirname, '../..', workspace) });
const folder = 'src/features/shell';
const files = [
  'app-link-props.ts',
  'app-link/app-link.native.tsx',
  'app-link/app-link.tsx',
  'coach-shell.test.ts',
  'coach-shell.ts',
  'frame-transition.tsx',
  'gesture-root/gesture-root.native.tsx',
  'gesture-root/gesture-root.test.ts',
  'gesture-root/gesture-root.tsx',
  'mount-gates.test.tsx',
  'nav-transition.ts',
  'platform-files.test.ts',
  'primary-nav.ts',
  'route-chrome-policy.ts',
  'route-map.test.ts',
  'route-map.ts',
  'route-on-web.native.ts',
  'route-on-web.ts',
  'route-pattern-structure.test.ts',
  'route-transition/components/route-transition-view.tsx',
  'route-transition/route-transition.tsx',
  'router-prefetch-context.ts',
  'screen-path.tsx',
  'shell-dock-active.ts',
  'shell-layout.ts',
  'shell-not-found.test.ts',
  'static-route-context.ts',
  'static-route.test.tsx',
  'static-route.tsx',
  'use-app-chrome.native.ts',
  'use-app-chrome.test.ts',
  'use-app-chrome.ts',
  'use-app-router.native.ts',
  'use-app-router.test.ts',
  'use-app-router.ts',
  'use-route-client-id.native.ts',
  'use-route-client-id.ts',
  'use-route-prefetch.ts',
  'use-web-pathname.ts',
];

const strictRule = 'outerkit/no-unnamed-effect';
const boundary = 'boundaries/dependencies';

void test('strict Outerkit covers Shell navigation and route contracts without expanding to failed-save modules', async () => {
  const protectedFiles = [
    'kept-sends.ts',
    'kept-values.ts',
    'say-failed-save.ts',
    'use-answered-mutate.ts',
  ];
  const sibling = await eslint.calculateConfigForFile(`${folder}/${protectedFiles[0]}`);
  assert.equal(sibling.rules[boundary]?.[0], 2);
  for (const file of protectedFiles) {
    const relative = `${folder}/${file}`;
    const config = await eslint.calculateConfigForFile(relative);
    assert.equal(config.rules[strictRule], undefined, relative);
    assert.notEqual(config.linterOptions.noInlineConfig, true, relative);
  }

  for (const file of files) {
    const relative = `${folder}/${file}`;
    const exactPath = `${workspace}/${relative}`;
    assert.ok(
      rootConfig.some(
        (config) => config.files?.flat().includes(exactPath) && config.rules?.[strictRule],
      ),
      exactPath,
    );
    const config = await eslint.calculateConfigForFile(relative);
    assert.equal(config.rules[strictRule]?.[0], 2, relative);
    assert.equal(config.linterOptions.noInlineConfig, true, relative);
    assert.deepEqual(config.rules[boundary], sibling.rules[boundary], relative);
    assert.deepEqual(
      config.rules['no-restricted-syntax'],
      sibling.rules['no-restricted-syntax'],
      relative,
    );
  }
});
