import { readFileSync } from 'node:fs';

const DOC = new URL('../../../../../docs/revamp/design/auth/design.md', import.meta.url);

/** The auth design doc's table rows between two headings, each as its trimmed cells. */
export const authDocRows = (from: string, to: string): string[][] => {
  const text = readFileSync(DOC, 'utf8');
  const start = text.indexOf(from);
  const end = text.indexOf(to, start + from.length);
  if (start < 0 || end < 0) throw new Error(`auth doc: no section between "${from}" and "${to}"`);
  return text
    .slice(start, end)
    .split('\n')
    .filter((line) => line.startsWith('|') && !/^\|\s*-/.test(line))
    .map((line) =>
      line
        .slice(1, -1)
        .split('|')
        .map((cell) => cell.trim()),
    );
};

/** The one row whose cells at `where` hold these words; throws when the doc has none or several. */
export const authDocRow = (rows: string[][], ...needles: string[]): string[] => {
  const hits = rows.filter((row) => needles.every((needle) => row.some((c) => c.includes(needle))));
  if (hits.length !== 1 || hits[0] === undefined)
    throw new Error(`auth doc: ${hits.length} rows hold ${needles.join(' + ')}`);
  return hits[0];
};
