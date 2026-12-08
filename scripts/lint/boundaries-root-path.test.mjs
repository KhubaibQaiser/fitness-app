// `pnpm lint` runs ESLint once per package (turbo), so its working directory is the package folder.
// eslint-plugin-boundaries matches element patterns against paths relative to its root path, which
// defaults to the working directory; without `boundaries/root-path` every file falls outside the
// elements and illegal imports pass silently. These tests run the real CLI from a package folder.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { test } from 'node:test';

const root = path.resolve(import.meta.dirname, '../..');
const eslintBin = path.join(root, 'node_modules/.bin/eslint');

function boundaryMessages(source) {
  const result = spawnSync(
    eslintBin,
    ['--stdin', '--stdin-filename', 'src/index.ts', '-f', 'json'],
    {
      cwd: path.join(root, 'packages/core'),
      input: source,
      encoding: 'utf8',
    },
  );
  // Exit 0 is clean, 1 is lint errors; anything else is a crash and must fail the test.
  assert.ok(result.status === 0 || result.status === 1, `eslint crashed: ${result.stderr}`);
  const [report] = JSON.parse(result.stdout);
  return report.messages.filter((m) => m.ruleId === 'boundaries/dependencies');
}

test('core importing db is reported when ESLint runs from packages/core', () => {
  // The explicit .ts extension: the config has no TypeScript import resolver yet, so only a path
  // with its extension resolves to a file the plugin can classify.
  const messages = boundaryMessages(
    "import * as d from '../../db/src/index.ts';\nexport const x = d;\n",
  );
  assert.equal(messages.length, 1);
  assert.match(messages[0].message, /"core" to elements of type "db"/);
});

test('core importing core is allowed when ESLint runs from packages/core', () => {
  const messages = boundaryMessages(
    "import * as m from './money/index.ts';\nexport const x = m;\n",
  );
  assert.deepEqual(messages, []);
});
