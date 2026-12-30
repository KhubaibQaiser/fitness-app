import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import nextConfig from '../../apps/web/next.config.mjs';

void test('the Web build compiles components and keeps existing memoization guarantees', () => {
  assert.equal(
    nextConfig.reactCompiler.environment.enablePreserveExistingMemoizationGuarantees,
    true,
  );
  assert.equal(nextConfig.reactCompiler.compilationMode ?? 'infer', 'infer');
});

void test('the Mobile client build enables React Compiler', () => {
  const app = JSON.parse(
    readFileSync(new URL('../../apps/mobile/app.json', import.meta.url), 'utf8'),
  );
  assert.equal(app.expo.experiments.reactCompiler, true);
});
