import { describe, expect, it } from 'vitest';
import { GLASS_DECK_COLORS } from './colors';
import { docSection } from './doc-section';
import { docRows, docRowsAll } from './doc-tables';
import { GLASS_DECK_STRENGTH } from './kind-lights';
import { GLASS_DECK_SHADOWS, shadowsCss } from './shadows';
import {
  GD_GLASS_TUNING,
  GLASS_BLUR,
  GLASS_BLUR_BASE,
  GLASS_SOLID,
  GLASS_TINTS,
  GLASS_TINTS_BASE,
} from './tuning';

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
  it.each(['light', 'dark'] as const)(
    '%s tints equal the doc, in both tables that list them',
    (mode) => {
      // 2.2 and 4.1 each list the glass tints: a tint is checked against every table that names it.
      const tables = [docRowsAll('### 2.2', '### 2.3'), docRowsAll('### 4.1', '### 4.2')];
      for (const [k, v] of Object.entries(GLASS_TINTS_BASE[mode])) {
        const listed = tables.filter((t) => t.has(k));
        expect(listed.length, `${k} is in no doc table`).toBeGreaterThan(0);
        for (const t of listed)
          for (const r of t.get(k) ?? [])
            expect(norm(v), k).toBe(norm(r[r.length - (mode === 'light' ? 2 : 1)] ?? ''));
      }
    },
  );
  it('the two doc tint tables agree with each other', () => {
    const a = docRowsAll('### 2.2', '### 2.3');
    for (const [name, rows] of docRowsAll('### 4.1', '### 4.2')) {
      const other = a.get(name);
      if (other === undefined) continue;
      for (const r of rows)
        expect(r.slice(-2).map(norm), name).toEqual(other[0]?.slice(-2).map(norm));
    }
  });
  it('has every doc colour and tint token in code (a doc token missing from code fails)', () => {
    const camel = (n: string) => n.replace(/-(\w)/g, (_m, c: string) => c.toUpperCase());
    const named = [
      ...docRowsAll('### 2.1', '### 2.3').keys(),
      ...docRowsAll('### 4.1', '### 4.2').keys(),
    ];
    for (const name of named) {
      const key = camel(name);
      expect(key in GLASS_DECK_COLORS.light || key in GLASS_TINTS.light, `doc token ${name}`).toBe(
        true,
      );
    }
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
    expect(GLASS_BLUR_BASE).toEqual({
      mid: { px: 22, saturation: 1.6 },
      near: { px: 40, saturation: 1.7 },
    });
    expect(GLASS_DECK_STRENGTH.light.poolA).toBe(0.8);
    expect(GLASS_DECK_STRENGTH.dark.grainA).toBe(0.06);
  });
});

describe('the applied glass values against doc section 4.2 (owner ruling O265)', () => {
  const rows = docRowsAll('### 4.2', '## 5.');
  it.each(['light', 'dark'] as const)('%s tints equal the applied-values table', (mode) => {
    for (const [k, v] of Object.entries(GLASS_TINTS[mode])) {
      const r = rows.get(k)?.[0];
      if (r === undefined) throw new Error(`doc 4.2 has no row ${k}`);
      expect(norm(v), k).toBe(norm(r[r.length - (mode === 'light' ? 2 : 1)] ?? ''));
    }
  });
  it('blur and saturation equal the applied-values table', () => {
    for (const depth of ['mid', 'near'] as const) {
      const r = rows.get(depth)?.[0];
      if (r === undefined) throw new Error(`doc 4.2 has no row ${depth}`);
      expect(r.slice(-2)).toEqual([
        `${GLASS_BLUR[depth].px} px`,
        String(GLASS_BLUR[depth].saturation),
      ]);
    }
  });
  it('states the three multipliers', () => {
    const text = docSection('### 4.2');
    const { opacity, blur, saturation } = GD_GLASS_TUNING;
    expect(text).toContain(`opacity x${opacity.toFixed(2)}`);
    expect(text).toContain(`blur x${blur.toFixed(2)}`);
    expect(text).toContain(`saturation x${saturation.toFixed(2)}`);
  });
});
