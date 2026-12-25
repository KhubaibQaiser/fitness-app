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

const logPsql = `case "$*" in *pg_database*) cat "$SANDBOX/state"; exit ;; esac
echo "$*" >> "$SANDBOX/psql-log"
case "$*" in *--file=-*) cat >> "$SANDBOX/psql-log" ;; esac`;
const psqlLog = () => {
  const file = path.join(sandbox, 'psql-log');
  return existsSync(file) ? readFileSync(file, 'utf8') : '';
};
const swap = (state, args = [], typed = env.PGHOST) => {
  writeFileSync(path.join(sandbox, 'state'), state.map((line) => `${line}\n`).join(''));
  fake('psql', logPsql);
  return run('swap.sh', args, `${typed}\n`);
};
const assertInOrder = (steps) => {
  const found = steps.map((step) => psqlLog().indexOf(step));
  assert.equal(found.includes(-1), false, psqlLog());
  assert.deepEqual(
    found,
    found.toSorted((a, b) => a - b),
  );
};
const assertNothingChanged = (result, message) => {
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, message);
  assert.equal(psqlLog(), '');
};

const LIVE = 'gymos true';
const CLOSED = 'gymos false';
const RESTORED = 'gymos_restored true';
const UNDONE = 'gymos_restored false';
const DAMAGED = 'gymos_damaged false';
const DATED = 'gymos_damaged_20261224 false';
const HELPER = 'rename_helper true';

for (const state of [
  [LIVE, RESTORED],
  [LIVE, RESTORED, DATED],
  [CLOSED, RESTORED, HELPER],
]) {
  test(`swap prepares, closes and renames from: ${state.join(', ')}`, () => {
    const result = swap(state);
    assert.equal(result.status, 0, result.stderr);
    assertInOrder([
      'UPDATE public.sessions SET revoked_at',
      'grants.sql',
      'ALTER DATABASE gymos WITH ALLOW_CONNECTIONS false',
      'pg_terminate_backend',
      'ALTER DATABASE gymos RENAME TO gymos_damaged',
      'ALTER DATABASE gymos_restored RENAME TO gymos',
      'DROP DATABASE rename_helper',
    ]);
    assert.equal(psqlLog().includes('CREATE DATABASE'), !state.includes(HELPER));
  });
}

test('swap finishes a swap that stopped between the renames', () => {
  const result = swap([RESTORED, DAMAGED, HELPER]);
  assert.equal(result.status, 0, result.stderr);
  assertInOrder([
    'pg_terminate_backend',
    "datname = 'gymos_restored'",
    'ALTER DATABASE gymos_restored RENAME TO gymos',
    'DROP DATABASE rename_helper',
  ]);
  assert.doesNotMatch(psqlLog(), /ALLOW_CONNECTIONS|RENAME TO gymos_damaged/);
});

for (const [state, message] of [
  [[LIVE, RESTORED, DAMAGED], /dated name/],
  [[LIVE], /no usable gymos_restored/],
  [[LIVE, DAMAGED], /no usable gymos_restored/],
  [[LIVE, UNDONE], /no usable gymos_restored/],
  [[UNDONE, 'gymos_damaged true', HELPER], /no usable gymos_restored/],
  [[RESTORED], /no gymos/],
]) {
  test(`swap changes nothing from: ${state.join(', ')}`, () => {
    assertNothingChanged(swap(state), message);
  });
}

test('swap leaves the live database alone when the restored one is empty', () => {
  writeFileSync(path.join(sandbox, 'state'), `${LIVE}\n${RESTORED}\n`);
  fake('psql', `${logPsql}\nexit 3`);
  assert.notEqual(run('swap.sh', [], `${env.PGHOST}\n`).status, 0);
  assert.doesNotMatch(psqlLog(), /ALTER DATABASE/);
});

for (const [state, args, name] of [
  [[LIVE, DAMAGED], ['back'], 'gymos_damaged'],
  [[LIVE, DATED], ['back', 'gymos_damaged_20261224'], 'gymos_damaged_20261224'],
  [[LIVE, DAMAGED, DATED], ['back', 'gymos_damaged_20261224'], 'gymos_damaged_20261224'],
  [[CLOSED, DAMAGED, HELPER], ['back'], 'gymos_damaged'],
]) {
  test(`swap ${args.join(' ')} returns to ${name} from: ${state.join(', ')}`, () => {
    const result = swap(state, args);
    assert.equal(result.status, 0, result.stderr);
    assert.match(psqlLog(), new RegExp(`--set=old=${name}( |$)`, 'm'));
    assert.match(psqlLog(), /--set=live=true/);
    assertInOrder([
      'ALTER DATABASE :"old" WITH ALLOW_CONNECTIONS false',
      'ALTER DATABASE gymos WITH ALLOW_CONNECTIONS false',
      'pg_terminate_backend',
      'ALTER DATABASE gymos RENAME TO gymos_restored',
      'ALTER DATABASE :"old" RENAME TO gymos',
      'ALTER DATABASE gymos WITH ALLOW_CONNECTIONS true',
      'DROP DATABASE rename_helper',
    ]);
  });
}

for (const state of [
  [UNDONE, DAMAGED, HELPER],
  [RESTORED, DAMAGED, HELPER],
]) {
  test(`swap back leaves the missing gymos out from: ${state.join(', ')}`, () => {
    const result = swap(state, ['back']);
    assert.equal(result.status, 0, result.stderr);
    assert.match(psqlLog(), /--set=live=false/);
  });
}

test('swap back only reopens gymos when a swap stopped before the renames', () => {
  const result = swap([CLOSED, RESTORED, HELPER], ['back']);
  assert.equal(result.status, 0, result.stderr);
  assert.match(psqlLog(), /ALTER DATABASE gymos WITH ALLOW_CONNECTIONS true/);
  assert.doesNotMatch(psqlLog(), /RENAME|ALLOW_CONNECTIONS false/);
});

test('swap back reopens gymos when it stopped just before reopening it', () => {
  const result = swap([CLOSED, UNDONE, HELPER], ['back']);
  assert.equal(result.status, 0, result.stderr);
  assert.match(psqlLog(), /ALTER DATABASE gymos WITH ALLOW_CONNECTIONS true/);
  assert.doesNotMatch(psqlLog(), /RENAME|ALLOW_CONNECTIONS false/);
});

for (const [state, args, message] of [
  [[LIVE, UNDONE], ['back'], /no swap to undo/],
  [[LIVE, UNDONE, DATED], ['back'], /no swap to undo/],
  [[LIVE, RESTORED], ['back'], /no swap to undo/],
  [[LIVE], ['back'], /no swap to undo/],
  [[LIVE, DAMAGED, DATED], ['back'], /gymos_damaged\ngymos_damaged_20261224\n[^]*name the one/],
  [[LIVE, DATED], ['back'], /gymos_damaged_20261224\n[^]*name the one/],
  [[LIVE, DAMAGED], ['back', 'gymos_damaged_20250101'], /no database gymos_damaged_20250101/],
  [[LIVE, DAMAGED], ['back', 'gymos'], /no database gymos/],
  [[LIVE, DAMAGED], ['bakc'], /usage/],
]) {
  test(`swap ${args.join(' ')} changes nothing from: ${state.join(', ')}`, () => {
    assertNothingChanged(swap(state, args), message);
  });
}

for (const args of [[], ['back']]) {
  const command = ['swap', ...args].join(' ');

  for (const typed of ['ep-other.example.test', '']) {
    test(`${command} does nothing when "${typed}" is typed instead of the host`, () => {
      assertNothingChanged(swap([LIVE, RESTORED, DAMAGED], args, typed), /not the host/);
    });
  }

  for (const host of ['ep-made-up-pooler.example.test', 'EP-MADE-UP-POOLER.example.test']) {
    test(`${command} refuses the pooled address ${host}`, () => {
      env.PGHOST = host;
      assertNothingChanged(swap([LIVE, RESTORED], args), /pooled/);
    });
  }
}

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
