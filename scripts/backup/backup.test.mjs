import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';

const PLAIN = 'PLAINTEXT-CLIENT-ROW';
const tools = {
  pg_dump: `for i in 1 2 3 4 5 6 7 8; do echo ${PLAIN}; done`,
  age: 'if [ "$1" = --decrypt ]; then for f; do :; done; base64 -d < "$f"; else base64; fi',
  aws: `printf '%s\\n' "$@" > "$SANDBOX/aws-args"
while [ $# -gt 0 ]; do [ "$1" = --body ] && cp "$2" "$SANDBOX/uploaded"; shift; done`,
  psql: 'case "$*" in *counts.sql*) echo counted ;; *public.clients*) echo 7 ;; *) echo 0 ;; esac',
  pg_restore: 'cat > "$SANDBOX/restored"',
};

let sandbox;
let env;

const fake = (name, body) => {
  const file = path.join(sandbox, 'bin', name);
  writeFileSync(file, `#!/usr/bin/env bash\nset -eu\n${body}\n`);
  chmodSync(file, 0o755);
};
const run = (script, args = []) =>
  spawnSync('bash', [path.join(import.meta.dirname, script), ...args], { env, encoding: 'utf8' });
const uploaded = () => existsSync(path.join(sandbox, 'uploaded'));
const restored = () => existsSync(path.join(sandbox, 'restored'));

const assertRefused = (result, message) => {
  assert.notEqual(result.status, 0);
  if (message) assert.match(result.stderr, message);
  assert.equal(uploaded(), false);
  assert.deepEqual(readdirSync(env.TMPDIR), []);
};

beforeEach(() => {
  sandbox = mkdtempSync(path.join(tmpdir(), 'gymos-backup-test-'));
  mkdirSync(path.join(sandbox, 'bin'));
  mkdirSync(path.join(sandbox, 'tmp'));
  for (const [name, body] of Object.entries(tools)) fake(name, body);
  env = {
    PATH: `${path.join(sandbox, 'bin')}:${process.env.PATH}`,
    TMPDIR: path.join(sandbox, 'tmp'),
    SANDBOX: sandbox,
    PGHOST: 'ep-made-up.example.test',
    PGUSER: 'backup',
    PGPASSWORD: 'made-up',
    PGDATABASE: 'gymos',
    BACKUP_AGE_RECIPIENTS: 'age1made-up',
    BACKUP_MIN_BYTES: '100',
    BACKUP_PREFIX: 'backups/pilot',
    R2_BUCKET: 'made-up-bucket',
    R2_ENDPOINT: 'https://r2.example.test',
  };
});

afterEach(() => rmSync(sandbox, { recursive: true }));

test('uploads the encrypted copy under a dated key and leaves nothing behind', () => {
  const result = run('backup.sh');
  assert.equal(result.status, 0, result.stderr);
  const body = readFileSync(path.join(sandbox, 'uploaded'), 'utf8');
  assert.match(Buffer.from(body, 'base64').toString(), new RegExp(PLAIN));
  assert.doesNotMatch(body + result.stdout + result.stderr, new RegExp(PLAIN));
  const args = readFileSync(path.join(sandbox, 'aws-args'), 'utf8');
  assert.match(args, /^backups\/pilot\/\d{8}T\d{6}Z\.dump\.age$/m);
  assert.match(args, /^--content-md5$/m);
  assert.deepEqual(readdirSync(env.TMPDIR), []);
});

test('a dump that breaks half way fails the run and uploads nothing', () => {
  fake('pg_dump', `${tools.pg_dump}\nexit 1`);
  assertRefused(run('backup.sh'));
});

test('a failed encryption fails the run and uploads nothing', () => {
  fake('age', 'cat > /dev/null; exit 1');
  assertRefused(run('backup.sh'));
});

test('a tiny copy fails the run and uploads nothing', () => {
  env.BACKUP_MIN_BYTES = '100000';
  assertRefused(run('backup.sh'), /smaller than 100000 bytes/);
});

test('a database without clients fails the run and uploads nothing', () => {
  fake('psql', 'echo 0');
  assertRefused(run('backup.sh'), /clients table is empty/);
});

test('a failed upload fails the run', () => {
  fake('aws', 'exit 1');
  assertRefused(run('backup.sh'));
});

test('a pooled address is refused before the dump starts', () => {
  env.PGHOST = 'ep-made-up-pooler.example.test';
  assertRefused(run('backup.sh'), /pooled/);
});

for (const name of ['PGHOST', 'PGPASSWORD', 'BACKUP_AGE_RECIPIENTS', 'R2_BUCKET']) {
  test(`an empty ${name} is refused`, () => {
    env[name] = '';
    assertRefused(run('backup.sh'), new RegExp(name));
  });
}

test('restore decrypts into an empty database and prints the counts', () => {
  const copy = path.join(sandbox, 'copy.age');
  writeFileSync(copy, Buffer.from(PLAIN).toString('base64'));
  const result = run('restore.sh', [copy, 'key']);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(readFileSync(path.join(sandbox, 'restored'), 'utf8'), PLAIN);
  assert.match(result.stdout, /counted/);
});

test('restore refuses a database that already has tables', () => {
  fake('psql', 'echo 3');
  const result = run('restore.sh', ['copy.age', 'key']);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /already has 3 tables/);
  assert.equal(restored(), false);
});

test('restore fails when the copy cannot be decrypted', () => {
  fake('age', 'exit 1');
  assert.notEqual(run('restore.sh', ['copy.age', 'key']).status, 0);
});
