#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const DESCRIPTION_RULES_SINCE = Date.parse('2026-12-26T00:00:00Z');
const MAX_VISIBLE_WORDS = 250;
const LARGE_CHANGE_LINES = 1000;
const REQUIRED_PARTS = ['What changes and why', 'Look here first', 'Risk and what was not checked'];
const SCREEN_ROOTS = /^(packages\/(app|ui)\/src|apps\/web\/(app|components)|apps\/mobile)\//;
const SCREEN_NAMES =
  /(\.tsx|\.css|(css|styles?|colors|motion|copy)(\.native)?\.ts|\/tokens\/[^/]+\.ts)$/;
const TEST_NAMES = /\.(test|spec)\.tsx?$/;
const NOT_READ_BY_HAND =
  /^(pnpm-lock\.yaml|packages\/contracts\/openapi\/.*\.json|packages\/db\/migrations\/meta\/.*|docs\/.*\.html)$/;
const RENDERED_PICTURE =
  /!\[(?:[^[\]]|\[[^\]]*\])*\]\(https:\/\/[^)\s]+|<img\b[^>]*\bsrc=["']https:\/\/|https:\/\/github\.com\/user-attachments\/assets\//i;

const section = (text, heading) => {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((l) => new RegExp(`^#{2,3}[ \\t]+${heading}[ \\t]*$`, 'i').test(l));
  if (start === -1) return '';
  const rest = lines.slice(start + 1);
  const level = lines[start].search(/[^#]/);
  const end = rest.findIndex((l) => new RegExp(`^#{1,${level}}[ \\t]`).test(l));
  return (end === -1 ? rest : rest.slice(0, end)).join('\n');
};

const aboveTheFold = (text) => {
  let depth = 0;
  return text
    .replace(/`[^`\n]*`/g, (code) => code.replace(/[<>]/g, ''))
    .split(/(<\/?details\b[^>]*>)/i)
    .filter((piece) => {
      if (/^<details\b/i.test(piece)) depth += 1;
      else if (/^<\/details\b/i.test(piece)) depth = Math.max(0, depth - 1);
      else return depth === 0;
      return false;
    })
    .join('');
};

const countWords = (text) =>
  text
    .replace(/^#{1,6}[ \t].*$/gm, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\]\([^)]*\)/g, ']')
    .replace(/<[^>]+>|https?:\/\/\S+/g, '')
    .split(/\s+/)
    .filter((word) => /[\p{L}\p{N}]/u.test(word)).length;

export const isScreenFile = (path) =>
  SCREEN_ROOTS.test(path) && SCREEN_NAMES.test(path) && !TEST_NAMES.test(path);

export const hasDescriptionRules = (createdAt) => {
  const opened = Date.parse(createdAt);
  if (Number.isNaN(opened)) throw new Error(`PR_CREATED_AT is not a date: ${createdAt}`);
  return opened >= DESCRIPTION_RULES_SINCE;
};

export const parseFiles = (tsv) => {
  const lines = tsv.split('\n').filter((line) => line !== '');
  if (lines.length === 0) throw new Error('The list of changed files is empty.');
  return lines.map((line) => {
    const [, path, changes] = /^(.+)\t(\d+)$/.exec(line) ?? [];
    if (path === undefined) throw new Error(`Cannot read this changed file: ${line}`);
    return { path, changes: Number(changes) };
  });
};

export const largeChangeWarning = (files) => {
  const lines = files
    .filter(({ path }) => !NOT_READ_BY_HAND.test(path))
    .reduce((sum, { changes }) => sum + changes, 0);
  return lines > LARGE_CHANGE_LINES
    ? `This PR changes ${lines} lines. Over ${LARGE_CHANGE_LINES} is usually too much to review well: split it, or say under "Look here first" what to read closely.`
    : null;
};

const descriptionProblems = (text, files) => {
  const visible = aboveTheFold(text);
  const problems = REQUIRED_PARTS.filter(
    (part) => !/[\p{L}\p{N}]/u.test(section(visible, part).replace(/<[^>]+>/g, '')),
  ).map((part) => `Fill in "## ${part}", above the fold.`);

  const pictures = section(visible, 'Pictures');
  if (
    files.some(({ path }) => isScreenFile(path)) &&
    !RENDERED_PICTURE.test(pictures) &&
    !/\bno visible change\b/i.test(pictures)
  ) {
    problems.push(
      'This PR changes screen files. Add a picture with an https link under "## Pictures", or write "No visible change" and why.',
    );
  }

  const words = countWords(visible);
  if (words > MAX_VISIBLE_WORDS) {
    problems.push(
      `The part above the fold has ${words} words. Keep it to ${MAX_VISIBLE_WORDS}, and move detail into the folded part.`,
    );
  }
  return problems;
};

export const checkPrBody = (body, { files = [], describes = true } = {}) => {
  const text = String(body ?? '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/^(```|~~~)[\s\S]*?^\1/gm, '');
  const problems = [];

  const ticked = [...section(text, 'Track').matchAll(/^\s*[-*]\s*\[[xX]\]\s*(.+)$/gm)].map((m) =>
    m[1].trim(),
  );
  if (ticked.length !== 1) {
    problems.push(`Tick exactly one box under "## Track" (found ${ticked.length}).`);
  }
  if (ticked.length === 1 && /^Docs-only\b/i.test(ticked[0])) return problems;

  if (!/docs\/(specs|adr)\/[\w.-]+\.md/.test(section(text, 'Spec / ADR'))) {
    problems.push(
      'Link a spec (`docs/specs/<name>.md`) or an ADR (`docs/adr/<name>.md`) under "## Spec / ADR".',
    );
  }
  const reviews = [
    ...section(text, 'Review').matchAll(/^\s*BLOCKERS:\s*(\d+)\s*,\s*NON-BLOCKING:\s*(\d+)\s*$/gm),
  ];
  if (reviews.length === 0) {
    problems.push(
      'Paste the reviewer subagent\'s last line ("BLOCKERS: <n>, NON-BLOCKING: <n>") under "## Review".',
    );
  } else {
    const blockers = Math.max(...reviews.map((m) => Number(m[1])));
    if (blockers > 0) {
      problems.push(`The review reports ${blockers} blocker(s). Fix them and re-run the reviewer.`);
    }
  }
  return describes ? [...problems, ...descriptionProblems(text, files)] : problems;
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const missing = ['PR_BODY', 'PR_CREATED_AT', 'PR_FILES_PATH'].filter(
    (name) => process.env[name] === undefined,
  );
  if (missing.length > 0) {
    console.error(`${missing.join(', ')} not set: run this from the pull_request workflow.`);
    process.exit(2);
  }
  const files = parseFiles(readFileSync(process.env.PR_FILES_PATH, 'utf8'));
  const describes = hasDescriptionRules(process.env.PR_CREATED_AT);
  const warning = largeChangeWarning(files);
  if (warning !== null) console.log(`::warning title=Large pull request::${warning}`);
  const problems = checkPrBody(process.env.PR_BODY, { files, describes });
  if (problems.length > 0) {
    console.error(
      'The PR body does not follow the PR template (.github/pull_request_template.md):',
    );
    for (const p of problems) console.error(`- ${p}`);
    process.exit(1);
  }
  console.log('PR body meets the contract.');
}
