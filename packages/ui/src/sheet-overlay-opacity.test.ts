import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// Tamagui 3's Sheet.Overlay skin defaults to opacity 0.45. Without an explicit base opacity of 1 the
// backdrop colour a sheet sets (rgba(0,0,0,0.18)) settles at less than half its strength (found in U4).
const roots = ['../../ui/src', '../../app/src'].map((dir) =>
  fileURLToPath(new URL(dir, import.meta.url)),
);

const overlayTags = roots.flatMap((root) =>
  readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.tsx'))
    .flatMap((file) =>
      [...readFileSync(`${root}/${file}`, 'utf8').matchAll(/<Sheet\.Overlay\b[^>]*>/g)].map(
        (match) => ({ file, tag: match[0] }),
      ),
    ),
);

describe('sheet backdrops keep their full colour', () => {
  it('finds the sheets in packages/ui and packages/app', () => {
    expect(overlayTags.length).toBeGreaterThanOrEqual(3);
  });

  it.each(overlayTags)('$file sets a base opacity of 1 on Sheet.Overlay', ({ tag }) => {
    expect(tag).toMatch(/\bopacity=(\{1\}|"1[ "])/);
  });
});
