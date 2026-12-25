import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./vercel-deploy.sh', import.meta.url));
const SHA = 'a1'.repeat(20);
const TOKEN = 'stand-in-token';
const bin = mkdtempSync(join(tmpdir(), 'vercel-deploy-'));
after(() => rmSync(bin, { recursive: true }));

const command = (name, body) => {
  writeFileSync(join(bin, name), `#!/usr/bin/env bash\n${body}\n`);
  chmodSync(join(bin, name), 0o755);
};
command('sleep', 'exit 0');
command(
  'curl',
  `printf '%s\\n' "$*" >> "$CALLS"
case "$*" in
  *"-X POST"*) [ "\${POST_FAILS:-}" ] && exit 22; echo '{"id":"dpl_1"}' ;;
  *) n=$(cat "$COUNT"); echo $((n + 1)) > "$COUNT"
     last=$(wc -l < "$STATES"); line=$((n + 1)); [ "$line" -le "$last" ] || line=$last
     sed -n "\${line}p" "$STATES" ;;
esac`,
);

const deploy = (states, { args = ['gymos-api', SHA], env = {} } = {}) => {
  const file = (name) => join(bin, name);
  writeFileSync(file('states'), states.map((s) => `${JSON.stringify(s)}\n`).join(''));
  writeFileSync(file('count'), '0\n');
  writeFileSync(file('calls'), '');
  const result = spawnSync('bash', [script, ...args], {
    env: {
      PATH: `${bin}:${process.env.PATH}`,
      VERCEL_API_TOKEN: TOKEN,
      GITHUB_REPOSITORY_ID: '42',
      CALLS: file('calls'),
      STATES: file('states'),
      COUNT: file('count'),
      ...env,
    },
    encoding: 'utf8',
  });
  return { ...result, calls: readFileSync(file('calls'), 'utf8') };
};
const at = (readyState, readySubstate) => ({
  readyState,
  readySubstate,
  url: 'app.example',
  inspectorUrl: 'https://vercel.example/log',
});

test('starts production for the exact commit and ends when production serves it', () => {
  const result = deploy([at('BUILDING'), at('READY', 'STAGED'), at('READY', 'PROMOTED')]);
  assert.equal(result.status, 0, result.stderr);
  const body = JSON.parse(/-d (\{[\s\S]*?\n\})/.exec(result.calls)[1]);
  assert.deepEqual(body, {
    name: 'gymos-api',
    project: 'gymos-api',
    target: 'production',
    gitSource: { type: 'github', ref: 'main', sha: SHA, repoId: 42 },
  });
  assert.match(result.stdout, /live/);
  assert.ok(!(result.stdout + result.stderr).includes(TOKEN));
});

test('asks for the state again after a failed answer, but starts the build only once', () => {
  const { calls } = deploy([at('READY', 'PROMOTED')]);
  const [start, ...polls] = calls.split(/^(?=-)/m);
  assert.match(start, /-X POST/);
  assert.match(start, /--max-time \d+/);
  assert.doesNotMatch(start, /--retry/);
  assert.equal(polls.length, 1);
  assert.match(polls[0], /--retry \d+ --retry-all-errors --max-time \d+/);
});

for (const state of ['ERROR', 'CANCELED']) {
  test(`fails with the log address when the build ends as ${state}`, () => {
    const result = deploy([at('BUILDING'), at(state)]);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /https:\/\/vercel\.example\/log/);
  });
}

test('fails and points to the runbook when a finished build does not go live', () => {
  const result = deploy([at('READY', 'STAGED')]);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /built but not live.*docs\/runbooks\/release\.md/);
});

test('fails when Vercel refuses the request', () => {
  const result = deploy([at('READY', 'PROMOTED')], { env: { POST_FAILS: '1' } });
  assert.notEqual(result.status, 0);
  assert.match(result.calls, /^[^\n]*-X POST/);
  assert.equal(result.stdout, '');
});

for (const [name, args] of [
  ['no commit', ['gymos-api']],
  ['a short commit', ['gymos-api', 'a1a1a1']],
]) {
  test(`refuses ${name} before it calls Vercel`, () => {
    const result = deploy([at('READY', 'PROMOTED')], { args });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /commit/);
    assert.equal(result.calls, '');
  });
}

test('refuses to start without a token', () => {
  const result = deploy([at('READY', 'PROMOTED')], { env: { VERCEL_API_TOKEN: '' } });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /set VERCEL_API_TOKEN/);
  assert.equal(result.calls, '');
});
