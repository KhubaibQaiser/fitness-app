import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = (file: string) => readFileSync(new URL(file, import.meta.url), 'utf8');

// There is no renderer in this package's test setup, so the wiring that a rendered test would see is read from the files.
describe.each(['gd-field.tsx', 'gd-field.native.tsx'])('%s', (file) => {
  const src = source(file);
  it('takes shakeTrigger and gives it to the well (9.15)', () => {
    expect(src).toContain('shakeTrigger = 0');
    expect(src).toMatch(/<GdShake trigger=\{shakeTrigger\}>/);
  });
  it('describes the input with the normalised message line, not the raw props', () => {
    expect(src).toContain('helper={f.helper} error={f.error}');
  });
});

describe.each(['gd-code-cells.tsx', 'gd-code-cells.native.tsx'])('%s', (file) => {
  it('keeps the label ink-2 whatever the focus (9.13)', () => {
    expect(source(file)).toContain('color: k.f.c.ink2,');
    expect(source(file)).not.toContain('focused ? k.f.c.ink');
  });
});
