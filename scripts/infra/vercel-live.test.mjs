import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SHA = 'b2'.repeat(20);
const TOKEN = 'stand-in-token';
const bin = mkdtempSync(join(tmpdir(), 'vercel-live-'));
const calls = join(bin, 'calls');
after(() => rmSync(bin, { recursive: true }));

writeFileSync(
  join(bin, 'curl'),
  `#!/usr/bin/env bash
printf '%s\\n' "$*" >> "$CALLS"
case "$*" in
  */v4/aliases/*) echo "$ALIAS" ;;
  */v13/deployments/*) echo "$DEPLOYMENT" ;;
  */internal/cron/nightly*) printf %s "\${CRON:-401}" ;;
  *) printf %s "\${HEALTH:-200}" ;;
esac
`,
);
chmodSync(join(bin, 'curl'), 0o755);

const run = (name, args, env = {}) => {
  writeFileSync(calls, '');
  const result = spawnSync(
    'bash',
    [fileURLToPath(new URL(`./${name}`, import.meta.url)), ...args],
    {
      env: {
        PATH: `${bin}:${process.env.PATH}`,
        CALLS: calls,
        VERCEL_API_TOKEN: TOKEN,
        ALIAS: '{"deploymentId":"dpl_live"}',
        DEPLOYMENT: JSON.stringify({ gitSource: { sha: SHA } }),
        ...env,
      },
      encoding: 'utf8',
    },
  );
  return { ...result, calls: readFileSync(calls, 'utf8') };
};
const liveCommit = (env) => run('vercel-live-commit.sh', ['app.example'], env);
const smoke = (env) => run('vercel-api-smoke.sh', ['https://api.example'], env);

test('prints the commit of the deployment that the live address serves', () => {
  const result = liveCommit();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, `${SHA}\n`);
  assert.match(result.calls, /\/v4\/aliases\/app\.example\?/);
  assert.match(result.calls, /\/v13\/deployments\/dpl_live\?withGitRepoInfo=true/);
  assert.ok(!result.stderr.includes(TOKEN));
});

for (const [name, env] of [
  ['the address serves nothing', { ALIAS: '{"deploymentId":null}' }],
  ['the deployment names no commit', { DEPLOYMENT: '{}' }],
  ['the commit is not a full one', { DEPLOYMENT: '{"gitSource":{"sha":"b2b2"}}' }],
]) {
  test(`fails and prints no commit when ${name}`, () => {
    const result = liveCommit(env);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /no live commit/);
    assert.equal(result.stdout, '');
  });
}

test('the check passes on a healthy API and starts no deployment', () => {
  const result = smoke();
  assert.equal(result.status, 0, result.stdout);
  assert.match(result.stdout, /ok \/health\/ready/);
  assert.doesNotMatch(result.calls, /POST|api\.vercel\.com/);
});

test('the check fails when the API is not ready or the nightly job answers without its key', () => {
  for (const env of [{ HEALTH: '503' }, { CRON: '200' }]) {
    const result = smoke(env);
    assert.notEqual(result.status, 0);
    assert.match(result.stdout, /FAIL/);
  }
});
