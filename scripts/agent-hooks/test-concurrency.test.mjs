import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

// CI and the agent stop hook both run the root `pnpm test`. Turbo's default concurrency (10) starts every package's
// vitest or jest at once, and each starts `cpus - 1` workers. On CI's 4-vCPU runner that starved the CPU, and tests
// on the default 5 s timeout failed at random (a different test each run). Two packages at a time keeps the total
// near the core count, and it's also the fastest full run on a laptop.
const MAX_CONCURRENCY = 2;

test('the root test script runs at most two turbo test tasks at once', () => {
  const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
  const script = pkg.scripts?.test;
  assert.match(script, /^turbo run test\b/, 'the root test script runs turbo');
  const flag = /--concurrency[= ](\d+)\b/.exec(script);
  assert.ok(flag, `the root test script sets --concurrency: ${script}`);
  const concurrency = Number(flag[1]);
  assert.ok(
    concurrency >= 1 && concurrency <= MAX_CONCURRENCY,
    `turbo test concurrency is ${concurrency}, above ${MAX_CONCURRENCY}`,
  );
});
