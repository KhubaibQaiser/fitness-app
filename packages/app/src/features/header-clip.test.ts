import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// A rounded top corner on a phone scroller slices a header control that sits at the column's edge (ruling O314, Tools;
// the Clients "New client" button). Columns that hold a header must not round the scroller; check-in is the one
// screen that rounds, and it widens the scroller by its gutter (check-in-web-css.ts) so nothing reaches the curve.
const root = path.resolve(import.meta.dirname);
const columns = readdirSync(root, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .flatMap((d) =>
    readdirSync(path.join(root, d.name))
      .filter((f) => f.endsWith('-column.tsx'))
      .map((f) => path.join(root, d.name, f)),
  );

describe('column scrollers that hold a header', () => {
  it('finds the Clients and Inbox columns', () => {
    expect(columns.map((f) => path.basename(f))).toEqual(
      expect.arrayContaining(['clients-column.tsx', 'inbox-column.tsx']),
    );
  });
  it.each(columns)('%s does not round its scroller', (file) => {
    expect(readFileSync(file, 'utf8')).not.toMatch(/borderTop(Start|End|Left|Right)Radius/);
  });
});
