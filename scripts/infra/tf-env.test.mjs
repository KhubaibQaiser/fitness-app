import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./tf-env.sh', import.meta.url));
const NEW = 'new1'.repeat(5);
const OLD = 'old1'.repeat(5);
const TOO_SHORT = 'only15lettersxx';

function source(env) {
  return spawnSync('bash', ['-ec', '. "$1" && printf %s "$TF_ENCRYPTION"', 'bash', script], {
    env: { PATH: process.env.PATH, ...env },
    encoding: 'utf8',
  });
}

test('state is written with the new passphrase and the old one is only a fallback', () => {
  const { status, stdout } = source({ GYMOS_STATE_PASSPHRASE: NEW, TF_STATE_PASSPHRASE: OLD });
  assert.equal(status, 0);
  assert.equal(
    stdout.trim(),
    `
key_provider "pbkdf2" "gymos" { passphrase = "${NEW}" }
method "aes_gcm" "gymos" { keys = key_provider.pbkdf2.gymos }
key_provider "pbkdf2" "main" { passphrase = "${OLD}" }
method "aes_gcm" "main" { keys = key_provider.pbkdf2.main }
state {
  method   = method.aes_gcm.gymos
  enforced = true
  fallback { method = method.aes_gcm.main }
}`.trim(),
  );
});

for (const name of ['GYMOS_STATE_PASSPHRASE', 'TF_STATE_PASSPHRASE']) {
  const valid = { GYMOS_STATE_PASSPHRASE: NEW, TF_STATE_PASSPHRASE: OLD };

  for (const [problem, value] of [
    ['empty', ''],
    ['too short', TOO_SHORT],
  ]) {
    test(`${name} ${problem} stops the job without printing a value`, () => {
      const { status, stdout, stderr } = source({ ...valid, [name]: value });
      assert.notEqual(status, 0);
      assert.equal(stdout, '');
      assert.match(stderr, new RegExp(name));
      for (const secret of [NEW, OLD, TOO_SHORT]) {
        assert.ok(!stderr.includes(secret));
      }
    });
  }
}

for (const character of ['-', '"', '\\', '$', '%', ' ', '\n']) {
  test(`GYMOS_STATE_PASSPHRASE with ${JSON.stringify(character)} stops the job without printing it`, () => {
    const { status, stdout, stderr } = source({
      GYMOS_STATE_PASSPHRASE: `${NEW}${character}${NEW}`,
      TF_STATE_PASSPHRASE: OLD,
    });
    assert.notEqual(status, 0);
    assert.equal(stdout, '');
    assert.match(stderr, /GYMOS_STATE_PASSPHRASE.*letters and digits/);
    assert.ok(!stderr.includes(NEW));
  });
}
