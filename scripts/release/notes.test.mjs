import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./notes.mjs', import.meta.url));
const root = mkdtempSync(join(tmpdir(), 'release-notes-'));
const repo = join(root, 'repo');
const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim();

const commit = (file, subject) => {
  mkdirSync(dirname(join(repo, file)), { recursive: true });
  writeFileSync(join(repo, file), subject);
  git('add', '-A');
  git('commit', '-qm', subject);
  return git('rev-parse', 'HEAD');
};
const mergePullRequest = (number, file, title) => {
  git('checkout', '-qb', `pr-${number}`);
  const head = commit(file, `work on ${number}`);
  git('checkout', '-q', 'main');
  git(
    'merge',
    '-q',
    '--no-ff',
    `pr-${number}`,
    '-m',
    `Merge pull request #${number} from x/pr-${number}`,
    '-m',
    title,
  );
  return { head, merge: git('rev-parse', 'HEAD') };
};

let api;
let first;
let screens;
let table;
let infra;

before(async () => {
  mkdirSync(repo);
  git('init', '-qb', 'main');
  git('config', 'user.name', 'Test');
  git('config', 'user.email', 'test@example.com');
  git('config', 'commit.gpgsign', 'false');
  first = commit('README.md', 'Start');
  screens = mergePullRequest(1, 'apps/web/page.tsx', 'Show the <b>list</b> of [clients](http://x)');
  table = mergePullRequest(2, 'packages/db/migrations/0001_table.sql', 'Add a table');
  infra = mergePullRequest(3, 'infra/paas/main.tf', 'Change the hosting');
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  api = createServer((request, response) => {
    const url = new URL(request.url, 'http://api');
    const body = api.answers(url);
    response.writeHead(body === undefined ? 500 : 200, { 'content-type': 'application/json' });
    response.end(JSON.stringify(body ?? { message: 'broken' }));
  });
  await new Promise((resolve) => api.listen(0, '127.0.0.1', resolve));
});

after(() => {
  api.close();
  rmSync(root, { recursive: true });
});

const answers =
  ({ checked = true, releases = [], live = [], reviewers = [{ type: 'User' }] }) =>
  ({ pathname, searchParams }) => {
    if (pathname.endsWith('/environments/production')) {
      return {
        protection_rules: [{ type: 'branch_policy' }, { type: 'required_reviewers', reviewers }],
      };
    }
    if (pathname.endsWith('/actions/workflows/ci.yml/runs')) {
      assert.equal(searchParams.get('event'), 'push');
      assert.equal(searchParams.get('branch'), 'main');
      assert.equal(searchParams.get('status'), 'success');
      return { total_count: checked ? 1 : 0, workflow_runs: [] };
    }
    if (pathname.endsWith('/actions/workflows/release.yml/runs')) {
      assert.equal(searchParams.get('status'), 'success');
      return { workflow_runs: releases.map((display_title) => ({ display_title })) };
    }
    if (pathname.endsWith('/deployments')) {
      assert.equal(searchParams.get('environment'), 'Production – gymos-pilot');
      return live.map(({ sha }, id) => ({ id, sha }));
    }
    const id = /\/deployments\/(\d+)\/statuses$/.exec(pathname)?.[1];
    return id === undefined ? undefined : [{ state: live[Number(id)].state }];
  };

const notes = async (sha, answer, env = {}) => {
  api.answers = answer;
  const output = join(root, 'output');
  const summary = join(root, 'summary');
  writeFileSync(output, '');
  writeFileSync(summary, '');
  const child = spawn(process.execPath, [script], {
    cwd: repo,
    env: {
      PATH: process.env.PATH,
      RELEASE_SHA: sha,
      DATABASE_ONLY: 'false',
      GH_TOKEN: 'stand-in',
      GITHUB_API_URL: `http://127.0.0.1:${api.address().port}`,
      GITHUB_SERVER_URL: 'https://github.com',
      GITHUB_REPOSITORY: 'owner/app',
      GITHUB_OUTPUT: output,
      GITHUB_STEP_SUMMARY: summary,
      ...env,
    },
  });
  let stderr = '';
  child.stderr.on('data', (chunk) => (stderr += chunk));
  const status = await new Promise((resolve) => child.on('close', resolve));
  return {
    status,
    stderr,
    output: readFileSync(output, 'utf8'),
    summary: readFileSync(summary, 'utf8'),
  };
};

test('lists every pull request since the last release and names the database files', async () => {
  const result = await notes(infra.merge, answers({ releases: [`Release ${screens.merge}`] }));
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.output, `sha=${infra.merge}\n`);
  assert.match(result.summary, /\[#2\]\(https:\/\/github\.com\/owner\/app\/pull\/2\) Add a table/);
  assert.match(result.summary, /\[#3\]\(\S+\) Change the hosting/);
  assert.doesNotMatch(result.summary, /pull\/1\)/);
  assert.match(result.summary, /Database changes: \*\*yes\*\*.*0001\\_table\.sql/);
  assert.match(result.summary, /Hosting or deploy files: \*\*yes\*\*.*infra\/paas\/main\.tf/);
  assert.match(result.summary, /Sign-in files: \*\*no\*\*/);
  assert.match(result.summary, /Last green release: \[/);
  assert.doesNotMatch(result.summary, /live now/i);
});

test('names every kind of sign-in file', async () => {
  const files = [
    'apps/api/src/auth-cookies.ts',
    'apps/api/src/human-check.ts',
    'packages/app/src/features/auth/auth-flow.ts',
  ];
  git('checkout', '-q', 'main');
  for (const file of files) commit(file, `Change ${file}`);
  const head = git('rev-parse', 'HEAD');
  git('update-ref', 'refs/remotes/origin/main', head);
  const result = await notes(head, answers({ releases: [`Release ${infra.merge}`] }));
  git('reset', '-q', '--hard', infra.merge);
  git('update-ref', 'refs/remotes/origin/main', infra.merge);
  assert.equal(result.status, 0, result.stderr);
  const line = /Sign-in files: \*\*yes\*\*.*/.exec(result.summary)?.[0];
  for (const file of files) assert.ok(line?.includes(file), file);
});

test('shows a title as plain text', async () => {
  const result = await notes(screens.merge, answers({ releases: [`Release ${first}`] }));
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.summary, /Show the &lt;b&gt;list&lt;\/b&gt; of \\\[clients\\\]\(http/);
  assert.match(result.summary, /Database changes: \*\*no\*\*/);
});

test('skips a database-only run when it looks for the last release', async () => {
  const result = await notes(
    infra.merge,
    answers({ releases: [`Database only ${infra.merge}`, `Release ${table.merge}`] }),
  );
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.summary, /pull\/3\)/);
  assert.doesNotMatch(result.summary, /pull\/2\)/);
});

test('starts the first release from the newest live web deployment', async () => {
  const live = [
    { sha: infra.merge, state: 'failure' },
    { sha: table.merge, state: 'success' },
  ];
  const result = await notes(infra.merge, answers({ live }));
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.summary, /Newest web deployment: \[/);
  assert.match(result.summary, /pull\/3\)/);
  assert.doesNotMatch(result.summary, /pull\/2\)/);
});

test('says plainly when an older version goes live, and what is taken back', async () => {
  const result = await notes(screens.merge, answers({ releases: [`Release ${infra.merge}`] }));
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.summary, /older than the last green release/);
  assert.match(result.summary, /pull\/2\)/);
  assert.match(result.summary, /pull\/3\)/);
  assert.match(result.summary, /The database stays as it is/);
});

test('says when the live commit is released again', async () => {
  const result = await notes(infra.merge, answers({ releases: [`Release ${infra.merge}`] }));
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.summary, /same commit as the last release/);
});

test('says that a database-only run changes no app', async () => {
  const result = await notes(infra.merge, answers({ releases: [`Release ${infra.merge}`] }), {
    DATABASE_ONLY: 'true',
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.summary, /Only the database/);
});

const refusals = [
  ['a short commit', () => screens.merge.slice(0, 9), {}, /40 characters/],
  ['a branch name', () => 'main', {}, /40 characters/],
  ['a commit that never was main', () => table.head, {}, /not a commit of main/],
  ['an unknown commit', () => 'a'.repeat(40), {}, /not a commit of main/],
  ['a commit without green CI', () => infra.merge, { checked: false }, /CI is not green/],
  [
    'to start while no approval is set up',
    () => infra.merge,
    { reviewers: [] },
    /has no required reviewer/,
  ],
  ['no known release or web deployment', () => infra.merge, {}, /no earlier version/i],
];
for (const [name, sha, state, message] of refusals) {
  test(`refuses ${name}`, async () => {
    const result = await notes(sha(), answers(state));
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, message);
    assert.equal(result.output, '');
  });
}

test('stops when GitHub does not answer', async () => {
  const result = await notes(infra.merge, () => undefined);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /500/);
  assert.equal(result.output, '');
});
