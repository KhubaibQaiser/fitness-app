import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  checkPrBody,
  hasDescriptionRules,
  isScreenFile,
  largeChangeWarning,
  parseFiles,
} from './check-pr-body.mjs';

const template = readFileSync(
  new URL('../../.github/pull_request_template.md', import.meta.url),
  'utf8',
);
const tick = (body, label, mark = 'x') => body.replace(`- [ ] ${label}`, `- [${mark}] ${label}`);
const write = (body, heading, words) =>
  body.replace(`## ${heading}\n`, `## ${heading}\n\n${words}\n`);
const SPEC_PLACEHOLDER = '- Link: `docs/specs/…` or `docs/adr/…`';
const REVIEW_PLACEHOLDER = 'BLOCKERS: , NON-BLOCKING:';
const PICTURE = '![Phone](https://raw.githubusercontent.com/o/r/screenshots/a/phone.png)';

const contractOnly = tick(template, 'Bugfix / hotfix')
  .replace(SPEC_PLACEHOLDER, '- Link: `docs/specs/fr-c6-plan-publish.md`')
  .replace(REVIEW_PLACEHOLDER, 'BLOCKERS: 0, NON-BLOCKING: 2');
const filled = [
  ['What changes and why', 'The menu hid the sheet. Now it leaves first.'],
  ['Look here first', 'The hand-over in `use-menu.ts`.'],
  ['Risk and what was not checked', 'Low. Not checked on an iPhone. Undo: revert.'],
].reduce((body, [heading, words]) => write(body, heading, words), contractOnly);
const SCREEN = [{ path: 'packages/app/src/features/home/today.tsx', changes: 4 }];

test('the untouched template fails on every rule, all reported at once', () => {
  const problems = checkPrBody(template, { files: SCREEN });
  assert.equal(problems.length, 7);
  assert.match(problems[0], /exactly one box under "## Track" \(found 0\)/);
  assert.match(problems[1], /spec .* or an ADR .* under "## Spec \/ ADR"/);
  assert.match(problems[2], /reviewer subagent/);
  assert.match(problems[3], /"## What changes and why"/);
  assert.match(problems[4], /"## Look here first"/);
  assert.match(problems[5], /"## Risk and what was not checked"/);
  assert.match(problems[6], /"## Pictures"/);
});

test('a filled-in body passes, also with CRLF line endings and a capital X', () => {
  assert.deepEqual(checkPrBody(filled), []);
  assert.deepEqual(checkPrBody(filled.replace(/\n/g, '\r\n')), []);
  assert.deepEqual(
    checkPrBody(
      filled.replace('- [x] Bugfix', '- [X] Bugfix').replace('fr-c6-plan-publish', '0017-x'),
    ),
    [],
  );
});

test('heading spacing and level do not matter', () => {
  assert.deepEqual(checkPrBody(filled.replace('## Track\n', '## Track  \n')), []);
  assert.deepEqual(checkPrBody(filled.replace('## Track\n', '### Track\n')), []);
});

test('exactly one Track: none or several fail, and docs-only cannot ride along', () => {
  const two = tick(filled, 'Infra / deploy');
  assert.match(checkPrBody(two)[0], /found 2/);
  const docsPlusCode = tick(tick(template, 'Bugfix / hotfix'), 'Docs-only (no executable change)');
  const problems = checkPrBody(docsPlusCode);
  assert.match(problems[0], /found 2/);
  assert.ok(
    problems.some((p) => /spec/.test(p)),
    'docs-only beside another track still needs a spec',
  );
});

test('docs-only alone needs only the Track', () => {
  assert.deepEqual(checkPrBody(tick(template, 'Docs-only (no executable change)')), []);
});

test('the review line must be exact, under "Review", and every copy must report zero blockers', () => {
  assert.match(checkPrBody(filled.replace('BLOCKERS: 0', 'BLOCKERS: 2'))[0], /2 blocker/);
  const twoLines = filled.replace(
    'BLOCKERS: 0, NON-BLOCKING: 2',
    'BLOCKERS: 0, NON-BLOCKING: 2\nBLOCKERS: 3, NON-BLOCKING: 0',
  );
  assert.match(checkPrBody(twoLines)[0], /3 blocker/);
  const lower = filled.replace('BLOCKERS: 0, NON-BLOCKING: 2', 'blockers: 0, non-blocking: 2');
  assert.match(checkPrBody(lower)[0], /reviewer subagent/);
  const fenced = filled.replace(
    'BLOCKERS: 0, NON-BLOCKING: 2',
    '```\nBLOCKERS: 0, NON-BLOCKING: 2\n```',
  );
  assert.match(checkPrBody(fenced)[0], /reviewer subagent/);
  assert.match(checkPrBody(fenced.replace(/```/g, '~~~'))[0], /reviewer subagent/);
  const inProse = filled.replace(
    'BLOCKERS: 0, NON-BLOCKING: 2',
    'The template says BLOCKERS: 0, NON-BLOCKING: 2',
  );
  assert.match(checkPrBody(inProse)[0], /reviewer subagent/);
});

test('template guidance, placeholders and links outside "Spec / ADR" do not count', () => {
  const noLink = filled.replace('- Link: `docs/specs/fr-c6-plan-publish.md`', SPEC_PLACEHOLDER);
  assert.match(checkPrBody(noLink)[0], /spec/);
  const linkInSummary = write(
    noLink,
    'What changes and why',
    'See docs/specs/fr-c6-plan-publish.md',
  );
  assert.match(checkPrBody(linkInSummary)[0], /spec/);
  const linkInComment = noLink.replace(
    SPEC_PLACEHOLDER,
    '<!-- docs/specs/fr-c6-plan-publish.md -->',
  );
  assert.match(checkPrBody(linkInComment)[0], /spec/);
  assert.equal(checkPrBody('').length, 6);
  assert.equal(checkPrBody(undefined).length, 6);
});

test('each part the reader decides from must hold words, not only template guidance', () => {
  for (const heading of [
    'What changes and why',
    'Look here first',
    'Risk and what was not checked',
  ]) {
    const emptied = filled.replace(new RegExp(`(## ${heading}\\n)\\n[^\\n]+\\n`), '$1');
    const problems = checkPrBody(emptied);
    assert.equal(problems.length, 1);
    assert.ok(problems[0].includes(`"## ${heading}"`));
  }
});

test('a screen change needs a picture that renders, or the words "No visible change"', () => {
  assert.match(checkPrBody(filled, { files: SCREEN })[0], /"## Pictures"/);
  for (const words of [
    PICTURE,
    '<img width="390" src="https://github.com/user-attachments/assets/1">',
    "<img src='https://github.com/user-attachments/assets/1'>",
    '![Menu [open]](https://raw.githubusercontent.com/o/r/s/a.png "Menu")',
    'https://github.com/user-attachments/assets/1',
    'No visible change: only the label a screen reader hears.',
  ]) {
    assert.deepEqual(checkPrBody(write(filled, 'Pictures', words), { files: SCREEN }), []);
  }
  for (const words of ['![Phone](docs/pr/phone.png)', 'N/A']) {
    assert.match(
      checkPrBody(write(filled, 'Pictures', words), { files: SCREEN })[0],
      /"## Pictures"/,
    );
  }
  const elsewhere = write(filled, 'Tests', PICTURE);
  assert.match(checkPrBody(elsewhere, { files: SCREEN })[0], /"## Pictures"/);
});

test('a part left empty is caught when the next open part was deleted', () => {
  const noTryIt = filled
    .replace(/## Try it\n[\s\S]*?(?=<details>)/, '')
    .replace('Low. Not checked on an iPhone. Undo: revert.', '');
  const problems = checkPrBody(noTryIt);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /"## Risk and what was not checked"/);
});

test('subheadings stay inside their part', () => {
  const body = write(
    filled.replace('The hand-over in `use-menu.ts`.', '### Template\n\nThe new parts.'),
    'Pictures',
    `### Before\n\n${PICTURE}`,
  );
  assert.deepEqual(checkPrBody(body, { files: SCREEN }), []);
});

test('the parts a person decides from cannot sit inside the fold', () => {
  const folded = `<details>\n<summary>All</summary>\n\n${filled}\n\n</details>`;
  assert.equal(checkPrBody(folded).length, 3);
});

test('tags written as code are words, and a link alone is an answer', () => {
  for (const words of [
    'The `<details>` fold.',
    '`<GdSheet>`',
    'https://github.com/o/r/pull/1/files',
  ]) {
    const body = filled.replace('The hand-over in `use-menu.ts`.', words);
    assert.deepEqual(checkPrBody(body), []);
  }
});

test('a link beside a relative picture does not make it render', () => {
  const words = '![Phone](docs/pr/a.png) from [the run](https://example.com)';
  assert.match(
    checkPrBody(write(filled, 'Pictures', words), { files: SCREEN })[0],
    /"## Pictures"/,
  );
});

test('the fold is not counted when it is open, nested or never closed', () => {
  const log = `<details>\n<summary>Log</summary>\n\n${'word '.repeat(300)}\n\n</details>`;
  const nested = write(filled, 'Tests', `${log}\n\n${'word '.repeat(300)}`);
  assert.deepEqual(checkPrBody(nested), []);
  assert.deepEqual(checkPrBody(nested.replace('<details>', '<details open>')), []);
  assert.deepEqual(checkPrBody(nested.replace(/<\/details>\s*$/, '')), []);
});

test('screen files are components and stylesheets, not tests or logic', () => {
  for (const path of [
    'packages/app/src/features/home/today.tsx',
    'packages/ui/src/components/field-css.ts',
    'packages/app/src/features/shell/shell-styles.ts',
    'apps/web/app/globals.css',
    'packages/ui/src/glass-deck/colors.ts',
    'packages/ui/src/glass-deck/gd-motion.ts',
    'packages/ui/src/tokens/floodlight.generated.ts',
    'packages/app/src/features/inbox/inbox-copy.ts',
    'apps/mobile/app/(coach)/clients/new.tsx',
  ]) {
    assert.equal(isScreenFile(path), true, path);
  }
  for (const path of [
    'packages/app/src/features/home/today.test.tsx',
    'packages/app/src/features/home/use-today.ts',
    'apps/api/src/routes/clients.ts',
    'docs/revamp/screens/today.html',
  ]) {
    assert.equal(isScreenFile(path), false, path);
  }
});

test('the visible part holds at most 250 words; the fold, links and guidance are not counted', () => {
  const words = (n) => Array.from({ length: n }, () => 'word').join(' ');
  const body = (n) =>
    `## What changes and why\n\n${words(n - 7)}\n\n## Look here first\n\none two\n\n` +
    `## Risk and what was not checked\n\none two three four five\n\n<!-- ${words(90)} -->\n\n` +
    `${PICTURE.replace('Phone', '')}\n\n<details>\n<summary>Checks</summary>\n\n${words(400)}\n\n` +
    `${contractOnly.slice(contractOnly.indexOf('## Track'))}`;
  assert.deepEqual(checkPrBody(body(250)), []);
  assert.match(checkPrBody(body(251))[0], /251 words.*250/);
});

test('the new rules leave pull requests opened before them alone', () => {
  assert.equal(hasDescriptionRules('2026-12-25T23:59:59Z'), false);
  assert.equal(hasDescriptionRules('2026-12-26T00:00:00Z'), true);
  assert.throws(() => hasDescriptionRules('yesterday'), /PR_CREATED_AT/);
  assert.deepEqual(checkPrBody(contractOnly, { files: SCREEN, describes: false }), []);
});

test('over 1,000 changed lines warns, and files nobody reads by hand do not count', () => {
  const file = (path, changes) => ({ path, changes });
  assert.equal(largeChangeWarning([file('packages/core/src/a.ts', 1000)]), null);
  assert.match(largeChangeWarning([file('packages/core/src/a.ts', 1001)]), /1001 lines.*1000/);
  assert.equal(
    largeChangeWarning([
      file('pnpm-lock.yaml', 5000),
      file('packages/contracts/openapi/openapi.v1.json', 5000),
      file('packages/db/migrations/meta/0040_snapshot.json', 5000),
      file('docs/revamp/screens/today.html', 5000),
    ]),
    null,
  );
});

test('the file list is read as path and changed lines, and a broken one is refused', () => {
  assert.deepEqual(parseFiles('a b.ts\t12\ndocs/x.md\t0\n'), [
    { path: 'a b.ts', changes: 12 },
    { path: 'docs/x.md', changes: 0 },
  ]);
  assert.throws(() => parseFiles(''), /empty/);
  assert.throws(() => parseFiles('a.ts\tmany\n'), /a\.ts/);
});

test('the workflow skips drafts and runs when a PR is marked ready', () => {
  const workflow = readFileSync(
    new URL('../../.github/workflows/pr-contract.yml', import.meta.url),
    'utf8',
  );
  assert.match(workflow, /^ {4}types: \[.*\bready_for_review\b.*\]$/m);
  assert.match(
    workflow,
    /^ {4}if: >-\n {6}github\.event\.pull_request\.user\.login != 'dependabot\[bot\]' &&\n {6}!github\.event\.pull_request\.draft$/m,
  );
});

test('a ticked box outside "Track" does not count as a Track', () => {
  const body = write(
    filled.replace('- [x] Bugfix / hotfix', '- [ ] Bugfix / hotfix'),
    'Verification',
    '- [x] `pnpm lint`',
  );
  assert.match(checkPrBody(body)[0], /found 0/);
});
