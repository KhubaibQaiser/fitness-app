import { describe, expect, it } from 'vitest';
import { GLASS_DECK_COLORS } from './colors';
import { docRows } from './doc-tables';
import { GLASS_DECK_STRENGTH } from './kind-lights';
import { GLASS_DECK_SHADOWS, shadowsCss } from './shadows';
import { GLASS_BLUR, GLASS_SOLID, GLASS_TINTS } from './tuning';

const kebab = (n: string) =>
  n.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`).replace('ink2', 'ink-2');
const norm = (s: string) => s.replace(/\s+/g, '').replace(/0\./g, '.');

describe('tokens against the doc tables (sections 2.1, 2.2, 4.1)', () => {
  const rows = docRows();
  const cell = (name: string, mode: 'light' | 'dark') => {
    const r = rows.get(name);
    if (r === undefined) throw new Error(`doc has no row ${name}`);
    return norm(r[r.length - (mode === 'light' ? 2 : 1)] ?? '');
  };
  it.each(['light', 'dark'] as const)('%s colours equal the doc', (mode) => {
    for (const [k, v] of Object.entries(GLASS_DECK_COLORS[mode]))
      expect(norm(v), k).toBe(cell(kebab(k), mode));
  });
  it.each(['light', 'dark'] as const)('%s tints equal the doc', (mode) => {
    for (const [k, v] of Object.entries(GLASS_TINTS[mode])) expect(norm(v), k).toBe(cell(k, mode));
  });
  it.each(['light', 'dark'] as const)('%s shadows equal the doc', (mode) => {
    // The doc writes `0 1px 1px rgba(...)`: a missing spread is 0.
    const layers = (css: string) =>
      css.split(/,(?![^(]*\))/).map((l) => {
        const m =
          /^\s*(-?[\d.]+)(?:px)?\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+(?:(-?[\d.]+)px\s+)?(rgba?\(.*\))\s*$/.exec(
            l,
          );
        if (m === null) throw new Error(`unreadable shadow layer: ${l}`);
        return {
          x: Number(m[1]),
          y: Number(m[2]),
          blur: Number(m[3]),
          spread: Number(m[4] ?? 0),
          color: norm(m[5] ?? ''),
        };
      });
    const doc = (name: string) => rows.get(name)?.[mode === 'light' ? 0 : 1] ?? '';
    const mine = (key: 'shadow' | 'shadowNear') =>
      GLASS_DECK_SHADOWS[mode][key].map((l) => ({ ...l, color: norm(l.color) }));
    expect(mine('shadow')).toEqual(layers(doc('shadow')));
    expect(mine('shadowNear')).toEqual(layers(doc('shadow-near')));
    expect(shadowsCss(GLASS_DECK_SHADOWS[mode].shadow)).toContain('px');
  });
  it('has the same keys in both themes', () => {
    for (const t of [GLASS_DECK_COLORS, GLASS_TINTS, GLASS_SOLID, GLASS_DECK_STRENGTH])
      expect(Object.keys(t.light)).toEqual(Object.keys(t.dark));
  });
  it('keeps the tuning blur and saturation of section 4.1', () => {
    expect(GLASS_BLUR).toEqual({
      mid: { px: 22, saturation: 1.6 },
      near: { px: 40, saturation: 1.7 },
    });
    expect(GLASS_DECK_STRENGTH.light.poolA).toBe(0.8);
    expect(GLASS_DECK_STRENGTH.dark.grainA).toBe(0.06);
  });
});
