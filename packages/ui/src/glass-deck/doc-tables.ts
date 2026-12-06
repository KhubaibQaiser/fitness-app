import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Test helper: the shared design doc, which the tokens are checked against. */
const DOC = fileURLToPath(
  new URL('../../../../docs/revamp/design/shared/design.md', import.meta.url),
);

export const designDoc = (): string => readFileSync(DOC, 'utf8');

/**
 * Every row of the tables between two headings (`## 8.` up to `## 9.`) whose first cell is a backticked
 * name: name to the cells of each row of that name (a token can appear in two tables), backticks off.
 * Names repeat across sections (`flag` is a colour and an icon), so a caller names its section.
 */
export const docRowsAll = (from = '## 2.', to = '## 5.'): Map<string, string[][]> => {
  const doc = designDoc();
  const start = doc.indexOf(`\n${from}`);
  const end = doc.indexOf(`\n${to}`, start + 1);
  if (start < 0 || end < 0) throw new Error(`doc sections ${from} to ${to} not found`);
  const rows = new Map<string, string[][]>();
  for (const line of doc.slice(start, end).split('\n')) {
    if (!line.startsWith('| `')) continue;
    const cells = line
      .split('|')
      .slice(1, -1)
      .map((c) => c.trim());
    const [name, ...rest] = cells;
    if (name === undefined) continue;
    const key = name.replace(/`/g, '');
    rows.set(key, [...(rows.get(key) ?? []), rest.map((c) => c.replace(/^`|`$/g, ''))]);
  }
  return rows;
};

/** As `docRowsAll`, one row per name: the last one wins, so use it only for names that appear once. */
export const docRows = (from = '## 2.', to = '## 5.'): Map<string, string[]> => {
  const rows = new Map<string, string[]>();
  for (const [name, all] of docRowsAll(from, to)) rows.set(name, all[all.length - 1] ?? []);
  return rows;
};

/** The type-role table of section 5: first cell (role name) to the other six cells, in table order. */
export const docTypeRows = (): Map<string, string[]> => {
  const doc = designDoc();
  const start = doc.indexOf('\n| Role ');
  const end = doc.indexOf('\n\n', start + 1);
  if (start < 0 || end < 0) throw new Error('doc type-role table not found');
  const rows = new Map<string, string[]>();
  for (const line of doc.slice(start, end).split('\n')) {
    if (!line.startsWith('| ') || line.startsWith('| Role ') || line.startsWith('| ---')) continue;
    const [name, ...rest] = line
      .split('|')
      .slice(1, -1)
      .map((c) => c.trim());
    if (name === undefined || rest.length !== 6)
      throw new Error(`unreadable type-role row: ${line}`);
    rows.set(name, rest);
  }
  return rows;
};
