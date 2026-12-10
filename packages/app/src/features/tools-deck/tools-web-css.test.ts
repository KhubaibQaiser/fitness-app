import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Reads the source: importing the module pulls in `@gymos/ui`, which this package's vitest cannot load.
const source = readFileSync(new URL('./tools-web-css.ts', import.meta.url), 'utf8');

describe('tools web css', () => {
  it('does not round the scroller, so the title and the help button are not cut at its top corners (O314)', () => {
    const scroll = source.match(/\$\{T\} \.scroll\{[^}]*\}/g) ?? [];
    expect(scroll.length).toBeGreaterThan(0);
    for (const rule of scroll) expect(rule).not.toContain('border-radius');
  });
});
