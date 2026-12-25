import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./require-reviewer.sh', import.meta.url));
const bin = mkdtempSync(join(tmpdir(), 'require-reviewer-'));
after(() => rmSync(bin, { recursive: true }));
writeFileSync(
  join(bin, 'gh'),
  `#!/usr/bin/env bash
[ "$1 $2 $3" = "api repos/owner/app/environments/production-infra --jq" ] || exit 9
[ "$ANSWER" ] || exit 1
jq -r "$4" <<<"$ANSWER"
`,
);
chmodSync(join(bin, 'gh'), 0o755);

const check = (answer) =>
  spawnSync('bash', [script, 'production-infra'], {
    env: {
      PATH: `${bin}:${process.env.PATH}`,
      GITHUB_REPOSITORY: 'owner/app',
      ANSWER: answer === undefined ? '' : JSON.stringify(answer),
    },
    encoding: 'utf8',
  });
const branch = { type: 'branch_policy' };

test('passes when the environment asks a reviewer', () => {
  const rule = { type: 'required_reviewers', reviewers: [{ type: 'User' }] };
  const result = check({ protection_rules: [branch, rule] });
  assert.equal(result.status, 0, result.stderr);
});

for (const [name, answer] of [
  ['there is only a branch rule', { protection_rules: [branch] }],
  ['the list of reviewers is empty', { protection_rules: [{ reviewers: [] }] }],
  ['GitHub does not answer', undefined],
]) {
  test(`stops when ${name}`, () => {
    const result = check(answer);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /production-infra has no required reviewer/);
  });
}
