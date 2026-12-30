import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import rootConfig from '../../eslint.config.mjs';

const workspace = 'packages/app';
const eslint = new ESLint({ cwd: path.resolve(import.meta.dirname, '../..', workspace) });
const folder = 'src/features/auth';
const files = [
  'components/auth-brand.tsx',
  'auth-copy.test.ts',
  'auth-copy.ts',
  'auth-doc.test-util.ts',
  'components/auth-footer.tsx',
  'components/auth-form.tsx',
  'components/auth-handoff-cover.tsx',
  'components/auth-info-line.tsx',
  'components/auth-link.tsx',
  'components/auth-live.tsx',
  'auth-motion.native.ts',
  'auth-motion.ts',
  'components/auth-notice.tsx',
  'auth-platform.native.ts',
  'auth-platform.ts',
  'components/auth-sentence.tsx',
  'components/auth-skeleton.tsx',
  'auth-spec.test.ts',
  'components/auth-stage.tsx',
  'auth-standalone.tsx',
  'auth-web-css.ts',
  'use-auth-arrive.ts',
  'use-auth-handoff-cover.ts',
  'components/use-auth-load.test.tsx',
  'components/use-auth-load.ts',
  'use-auth-look.ts',
  'use-auth-sentence.ts',
];

const strictRule = 'outerkit/no-unnamed-effect';
const boundary = 'boundaries/dependencies';

void test('strict Outerkit covers Auth presentation without expanding to held screen and typography modules', async () => {
  const heldFiles = ['components/auth-frame/auth-frame.tsx', 'auth-screen.tsx', 'auth-spec.ts'];
  const sibling = await eslint.calculateConfigForFile(`${folder}/${heldFiles[0]}`);
  assert.equal(sibling.rules[boundary]?.[0], 2);
  for (const file of heldFiles) {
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
