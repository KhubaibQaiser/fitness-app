import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./tf-env.sh', import.meta.url));
const PASSPHRASE = 'new1'.repeat(5);
const TOO_SHORT = 'only15lettersxx';

function source(env) {
  return spawnSync('bash', ['-ec', '. "$1" && printf %s "$TF_ENCRYPTION"', 'bash', script], {
    env: { PATH: process.env.PATH, ...env },
    encoding: 'utf8',
  });
}

test('state is read and written with one passphrase', () => {
  const { status, stdout } = source({ GYMOS_STATE_PASSPHRASE: PASSPHRASE });
  assert.equal(status, 0);
  assert.equal(
    stdout.trim(),
    `
key_provider "pbkdf2" "gymos" { passphrase = "${PASSPHRASE}" }
method "aes_gcm" "gymos" { keys = key_provider.pbkdf2.gymos }
state {
  method   = method.aes_gcm.gymos
  enforced = true
}`.trim(),
  );
});

for (const [problem, value] of [
  ['empty', ''],
  ['too short', TOO_SHORT],
]) {
  test(`GYMOS_STATE_PASSPHRASE ${problem} stops the job without printing a value`, () => {
    const { status, stdout, stderr } = source({ GYMOS_STATE_PASSPHRASE: value });
    assert.notEqual(status, 0);
    assert.equal(stdout, '');
    assert.match(stderr, /GYMOS_STATE_PASSPHRASE/);
    assert.ok(!stderr.includes(TOO_SHORT));
  });
}

for (const character of ['-', '"', '\\', '$', '%', ' ', '\n']) {
  test(`GYMOS_STATE_PASSPHRASE with ${JSON.stringify(character)} stops the job without printing it`, () => {
    const { status, stdout, stderr } = source({
      GYMOS_STATE_PASSPHRASE: `${PASSPHRASE}${character}${PASSPHRASE}`,
    });
    assert.notEqual(status, 0);
    assert.equal(stdout, '');
    assert.match(stderr, /GYMOS_STATE_PASSPHRASE.*letters and digits/);
    assert.ok(!stderr.includes(PASSPHRASE));
  });
}
