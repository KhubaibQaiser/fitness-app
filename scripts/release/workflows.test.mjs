import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const folder = new URL('../../.github/workflows/', import.meta.url);
const read = (name) => readFileSync(new URL(name, folder), 'utf8');
const release = read('release.yml');
const deploy = read('deploy-paas.yml');

const triggers = (text) =>
  [.../^on:\n((?: .*\n|\n)+)/m.exec(text)[1].matchAll(/^ {2}(\w+):/gm)].map((match) => match[1]);
const scripts = (text) =>
  [...text.matchAll(/^( +)(?:- )?run: (?:\|\n((?:\1 .*\n|\n)+)|(.*))/gm)].map(
    (match) => match[2] ?? match[3],
  );

test('a release starts by hand only', () => {
  assert.deepEqual(triggers(release), ['workflow_dispatch']);
});

test('the deploy recipe runs only when another workflow calls it', () => {
  assert.deepEqual(triggers(deploy), ['workflow_call']);
});

test('only the release workflow deploys to production', () => {
  const callers = readdirSync(folder).filter((name) => read(name).includes('/deploy-paas.yml'));
  assert.deepEqual(callers, ['release.yml']);
});

test('no other workflow opens the production environment', () => {
  const named = readdirSync(folder).filter((name) =>
    /^\s+(?:environment|name): ['"]?production['"]?\s*(?:#.*)?$/im.test(read(name)),
  );
  assert.deepEqual(named, ['deploy.yml', 'release.yml']);
});

test('the production job waits for the notes and deploys the commit they checked', () => {
  const job = /^ {2}production:\n([\s\S]*)/m.exec(release)[1];
  assert.match(job, /^ {4}needs: notes$/m);
  assert.match(job, /^ {4}uses: \.\/\.github\/workflows\/deploy-paas\.yml$/m);
  assert.match(job, /^ {6}environment: production$/m);
  assert.match(job, /^ {6}sha: \$\{\{ needs\.notes\.outputs\.sha \}\}$/m);
  assert.doesNotMatch(job, /^ {4}if:/m);
});

test('the notes job reads no secret and opens no environment', () => {
  const job = /^ {2}notes:\n([\s\S]*?)^ {2}production:/m.exec(release)[1];
  assert.doesNotMatch(job, /secrets\.|environment:/);
});

test('one release runs at a time and none is cancelled half way', () => {
  assert.match(release, /^concurrency:\n {2}group: release\n {2}cancel-in-progress: false$/m);
});

test('the run title has the form the notes read back', () => {
  assert.match(
    release,
    /^run-name: \$\{\{ inputs\.database_only && 'Database only' \|\| 'Release' \}\} \$\{\{ inputs\.sha \|\| github\.sha \}\}$/m,
  );
});

test('the deploy job opens the environment it was called with, and nothing else', () => {
  assert.equal([...deploy.matchAll(/^ {4}runs-on:/gm)].length, 1);
  assert.match(deploy, /^ {4}environment: \$\{\{ inputs\.environment \}\}$/m);
});

test('the settings are checked, then the database comes, then the API, the web app and the check', () => {
  const steps = [
    'Check the settings',
    'Run migrations',
    'Deploy the API',
    'Deploy the web app',
    'Check the live app',
  ];
  const places = steps.map((step) => deploy.indexOf(`- name: ${step}\n`));
  assert.ok(!places.includes(-1));
  assert.deepEqual(
    places,
    places.toSorted((a, b) => a - b),
  );
  assert.doesNotMatch(deploy, /continue-on-error|always\(\)|failure\(\)|\|\| true/);
});

test('the migrations are those of the released commit', () => {
  assert.match(deploy, /^ {10}ref: \$\{\{ inputs\.sha \}\}\n {10}path: target$/m);
  const step = /- name: Run migrations\n([\s\S]*?)(?=\n {6}- )/.exec(deploy)[1];
  assert.match(step, /^ {8}working-directory: target$/m);
});

test('no script in these workflows is built from an input', () => {
  for (const text of [release, deploy]) {
    assert.ok(scripts(text).length > 0);
    for (const script of scripts(text)) assert.doesNotMatch(script, /\$\{\{/);
  }
});

test('CI on main changes nothing in production', () => {
  assert.doesNotMatch(read('ci.yml'), /secrets: inherit|secrets\.DATABASE_URL|^ {4}environment:/m);
});

const infra = read('infra-paas.yml');
const infraJob = (name) =>
  new RegExp(`^ {2}${name}:\\n([\\s\\S]*?)(?=^ {2}[\\w-]+:\\n|$(?![\\s\\S]))`, 'm').exec(infra)[1];

test('infra changes start by hand; a pull request only runs the checks without keys', () => {
  assert.deepEqual(triggers(infra), ['pull_request', 'workflow_dispatch']);
  assert.doesNotMatch(infraJob('validate'), /secrets\.|environment:/);
  assert.match(infraJob('plan'), /^ {4}if: .*github\.event_name == 'workflow_dispatch'/m);
});

test('an infra run stops before the plan when nobody is asked', () => {
  assert.match(
    infraJob('validate'),
    /if: \$\{\{ github\.event_name == 'workflow_dispatch' \}\}\n(?: {8}.*\n)*? {8}run: scripts\/infra\/require-reviewer\.sh production-infra$/m,
  );
  assert.match(infraJob('plan'), /^ {4}needs: validate$/m);
});

test('an infra run asks twice: before the plan and before the apply', () => {
  assert.equal([...infra.matchAll(/^ {6}name: production-infra$/gm)].length, 2);
  for (const job of ['plan', 'apply']) assert.match(infraJob(job), /name: production-infra/);
  assert.match(infraJob('apply'), /^ {4}needs: plan$/m);
  assert.match(
    infraJob('apply'),
    /^ {4}if: .*needs\.plan\.outputs\.changes == 'true' && inputs\.apply/m,
  );
});

test('after an apply the live commit is deployed again, not the newest one', () => {
  const apply = infraJob('apply');
  assert.match(apply, /vercel-live-commit\.sh/);
  assert.doesNotMatch(infra, /GITHUB_SHA|FORCE_DEPLOY|github\.sha/);
});
