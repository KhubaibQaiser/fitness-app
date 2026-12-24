import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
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

const sha256 = (content) => createHash('sha256').update(content).digest('hex');

let sandbox;
let env;

const fake = (name, body) => {
  const file = path.join(sandbox, 'bin', name);
  writeFileSync(file, `#!/usr/bin/env bash\nset -eu\n${body}\n`);
  chmodSync(file, 0o755);
};
const run = (script, args = [], input = '') =>
  spawnSync('bash', [path.join(import.meta.dirname, script), ...args], {
    env,
    input,
    encoding: 'utf8',
  });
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
  assert.match(result.stdout, new RegExp(sha256(body)));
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

const makeCopy = () => {
  const file = path.join(sandbox, 'copy.age');
  const content = Buffer.from(PLAIN).toString('base64');
  writeFileSync(file, content);
  return { file, sha: sha256(content) };
};

test('restore decrypts into an empty database and prints the counts', () => {
  const copy = makeCopy();
  const result = run('restore.sh', [copy.file, 'key', copy.sha]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(readFileSync(path.join(sandbox, 'restored'), 'utf8'), PLAIN);
  assert.match(result.stdout, /counted/);
});

test('restore refuses a database that already has tables', () => {
  fake('psql', 'echo 3');
  const copy = makeCopy();
  const result = run('restore.sh', [copy.file, 'key', copy.sha]);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /already has 3 tables/);
  assert.equal(restored(), false);
});

test('restore refuses a copy whose sha256 is not the one in the log', () => {
  const result = run('restore.sh', [makeCopy().file, 'key', sha256('another file')]);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /not the file the backup run stored/);
  assert.equal(restored(), false);
});

test('restore asks for the sha256', () => {
  const result = run('restore.sh', [makeCopy().file, 'key']);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /usage/);
  assert.equal(restored(), false);
});

test('restore fails when the copy cannot be decrypted', () => {
  fake('age', 'exit 1');
  const copy = makeCopy();
  assert.notEqual(run('restore.sh', [copy.file, 'key', copy.sha]).status, 0);
});

const logPsql = `echo "$*" >> "$SANDBOX/psql-log"
case "$*" in *--file=-*) cat >> "$SANDBOX/psql-log" ;; *pg_database*) echo 0 ;; esac`;
const psqlLog = () => {
  const file = path.join(sandbox, 'psql-log');
  return existsSync(file) ? readFileSync(file, 'utf8') : '';
};
const swap = (typed = env.PGHOST) => run('swap.sh', [], `${typed}\n`);

test('swap prepares the restored database, then closes and renames the damaged one', () => {
  fake('psql', logPsql);
  const result = swap();
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /ep-made-up\.example\.test/);
  const steps = [
    'pg_database',
    'UPDATE public.sessions SET revoked_at',
    'grants.sql',
    'CREATE DATABASE rename_helper',
    'ALTER DATABASE gymos WITH ALLOW_CONNECTIONS false',
    'pg_terminate_backend',
    'ALTER DATABASE gymos RENAME TO gymos_damaged',
    'ALTER DATABASE gymos_restored RENAME TO gymos',
    'DROP DATABASE rename_helper',
  ].map((step) => psqlLog().indexOf(step));
  assert.equal(steps.includes(-1), false, psqlLog());
  assert.deepEqual(
    steps,
    steps.toSorted((a, b) => a - b),
  );
});

test('swap leaves the live database alone when the restored one is not usable', () => {
  fake('psql', `${logPsql}\nexit 2`);
  assert.notEqual(swap().status, 0);
  assert.doesNotMatch(psqlLog(), /ALTER DATABASE/);
});

test('swap changes nothing when gymos_damaged already exists', () => {
  fake('psql', logPsql.replace('echo 0', 'echo 1'));
  const result = swap();
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /gymos_damaged already exists/);
  assert.doesNotMatch(psqlLog(), /UPDATE|ALTER|CREATE|DROP/);
});

for (const typed of ['ep-other.example.test', '']) {
  test(`swap does nothing when "${typed}" is typed instead of the host`, () => {
    fake('psql', logPsql);
    assert.notEqual(swap(typed).status, 0);
    assert.equal(psqlLog(), '');
  });
}

test('swap refuses a pooled address', () => {
  fake('psql', logPsql);
  env.PGHOST = 'ep-made-up-pooler.example.test';
  const result = swap();
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /pooled/);
  assert.equal(psqlLog(), '');
});

const pinged = (body) => {
  env.PING_URL = 'https://ping.example.test/made-up-token';
  fake('curl', body);
  return run('ping.sh');
};

test('ping passes on the answer OK', () => {
  assert.equal(pinged('printf OK').status, 0);
});

for (const answer of ['OK (not found)', 'OK (rate limited)', '<a href="$PING_URL">Moved</a>', '']) {
  test(`ping fails on the answer "${answer}" and does not show the address`, () => {
    const result = pinged(`printf '%s' "${answer.replaceAll('"', '\\"')}"`);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /did not count/);
    assert.doesNotMatch(result.stdout + result.stderr, /made-up-token/);
  });
}

test('ping fails when curl fails or the address is missing', () => {
  assert.notEqual(pinged('exit 22').status, 0);
  delete env.PING_URL;
  assert.notEqual(run('ping.sh').status, 0);
});
