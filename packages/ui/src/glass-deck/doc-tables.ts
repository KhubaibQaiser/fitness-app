import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Test helper: the shared design doc, which the tokens are checked against. */
const DOC = fileURLToPath(
  new URL('../../../../docs/revamp/design/shared/design.md', import.meta.url),
);

export const designDoc = (): string => readFileSync(DOC, 'utf8');

/**
 * Rows of the tables between two headings (`## 8.` up to `## 9.`) whose first cell is a backticked name:
 * name to its other cells, backticks off. Names repeat across sections (`flag` is a colour and an icon),
 * so a caller names its section.
 */
export const docRows = (from = '## 2.', to = '## 5.'): Map<string, string[]> => {
  const doc = designDoc();
  const start = doc.indexOf(`\n${from}`);
  const end = doc.indexOf(`\n${to}`, start + 1);
  if (start < 0 || end < 0) throw new Error(`doc sections ${from} to ${to} not found`);
  const rows = new Map<string, string[]>();
  for (const line of doc.slice(start, end).split('\n')) {
    if (!line.startsWith('| `')) continue;
    const cells = line
      .split('|')
      .slice(1, -1)
      .map((c) => c.trim());
    const [name, ...rest] = cells;
    if (name === undefined) continue;
    rows.set(
      name.replace(/`/g, ''),
      rest.map((c) => c.replace(/^`|`$/g, '')),
    );
  }
  return rows;
};
