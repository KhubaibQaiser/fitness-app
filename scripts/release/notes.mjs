import { spawnSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';

const LIVE_WEB = 'Production – gymos-pilot';
const DATABASE = /^packages\/db\/migrations\/[^/]+\.sql$/;
const HOSTING = /^(infra\/|scripts\/(infra|release)\/|\.github\/|apps\/[^/]+\/vercel\.json$)/;
const SIGN_IN =
  /^(apps\/api\/src\/(auth\/|(auth-cookies|human-check|routes\/(auth|password))\.ts$)|packages\/(modules\/src\/identity|app\/src\/features\/auth)\/)/;

const required = (name) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
};

const git = (...args) => {
  const { status, stdout, stderr } = spawnSync('git', args, {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  if (status !== 0) throw new Error(`git ${args[0]} failed: ${stderr}`);
  return stdout;
};

const github = async (path, query = {}) => {
  const url = new URL(
    `${required('GITHUB_API_URL')}/repos/${required('GITHUB_REPOSITORY')}/${path}`,
  );
  url.search = new URLSearchParams(query);
  const response = await fetch(url, {
    headers: {
      accept: 'application/vnd.github+json',
      authorization: `Bearer ${required('GH_TOKEN')}`,
      'x-github-api-version': '2022-11-28',
    },
  });
  if (!response.ok) throw new Error(`GitHub answered ${response.status} for ${path}`);
  return response.json();
};

const lastRelease = async () => {
  const { workflow_runs: runs } = await github('actions/workflows/release.yml/runs', {
    branch: 'main',
    status: 'success',
    per_page: '100',
  });
  for (const { display_title: title } of runs) {
    const sha = /^Release ([0-9a-f]{40})$/.exec(title)?.[1];
    if (sha) return sha;
  }
  return undefined;
};

const newestLiveWeb = async () => {
  const deployments = await github('deployments', { environment: LIVE_WEB, per_page: '10' });
  for (const { id, sha } of deployments) {
    const [latest] = await github(`deployments/${id}/statuses`, { per_page: '1' });
    if (latest?.state === 'success') return sha;
  }
  return undefined;
};

const plain = (text) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/[\\`*_[\]|~]/g, '\\$&');

const mergedBetween = (from, to, repository) =>
  git('log', '--first-parent', '--format=%H%x1f%s%x1f%b%x1e', `${from}..${to}`)
    .split('\x1e')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const [sha, subject, body] = entry.split('\x1f');
      const number = /^Merge pull request #(\d+) /.exec(subject)?.[1];
      const title = number && body.trim() ? body.trim().split('\n')[0] : subject;
      const link = number
        ? `[#${number}](${repository}/pull/${number})`
        : `[${sha.slice(0, 9)}](${repository}/commit/${sha})`;
      return `- ${link} ${plain(title)}`;
    });

const touched = (label, files, pattern) => {
  const names = files.filter((file) => pattern.test(file));
  const shown = names.slice(0, 10).map(plain).join(', ');
  const rest = names.length > 10 ? ` and ${names.length - 10} more` : '';
  return `- ${label}: ${names.length ? `**yes** (${shown}${rest})` : '**no**'}`;
};

const sha = required('RELEASE_SHA');
if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error('The commit must have 40 characters');
const main = git('rev-list', '--first-parent', 'origin/main').split('\n');
const position = main.indexOf(sha);
if (position === -1) throw new Error(`${sha} is not a commit of main`);

const { protection_rules: rules } = await github('environments/production');
if (!rules.some(({ reviewers }) => reviewers?.length))
  throw new Error('The production environment has no required reviewer');

const checks = await github('actions/workflows/ci.yml/runs', {
  branch: 'main',
  event: 'push',
  head_sha: sha,
  status: 'success',
  per_page: '1',
});
if (checks.total_count < 1) throw new Error(`CI is not green on main for ${sha}`);

const released = await lastRelease();
const earlier = released ?? (await newestLiveWeb());
const earlierName = released ? 'Last green release' : 'Newest web deployment';
const earlierPosition = main.indexOf(earlier);
if (earlierPosition === -1) throw new Error('No earlier version was found on main to compare with');

const repository = `${required('GITHUB_SERVER_URL')}/${required('GITHUB_REPOSITORY')}`;
const older = position > earlierPosition;
const [from, to] = older ? [sha, earlier] : [earlier, sha];
const changes = mergedBetween(from, to, repository);
const files = git('diff', '--name-only', '--no-renames', from, to).split('\n').filter(Boolean);

const lead = older
  ? 'This commit is **older than the last green release**. The changes below are taken back. The database stays as it is.'
  : changes.length
    ? `New since the last release: ${changes.length}`
    : 'This is the same commit as the last release.';

appendFileSync(
  required('GITHUB_STEP_SUMMARY'),
  [
    required('DATABASE_ONLY') === 'true'
      ? '## Only the database is brought up to date'
      : '## Release to production',
    '',
    `Commit [${sha.slice(0, 9)}](${repository}/commit/${sha}). ${earlierName}: [${earlier.slice(0, 9)}](${repository}/commit/${earlier}).`,
    '',
    lead,
    '',
    ...changes,
    '',
    touched('Database changes', files, DATABASE),
    touched('Hosting or deploy files', files, HOSTING),
    touched('Sign-in files', files, SIGN_IN),
    '- CI on main: **green**',
    '',
  ].join('\n'),
);
appendFileSync(required('GITHUB_OUTPUT'), `sha=${sha}\n`);
