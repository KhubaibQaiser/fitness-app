import { describe, expect, it } from 'vitest';
import { docSection, docTableRows } from './doc-section';
import {
  GD_RING_CIRCUMFERENCE,
  GD_RING_MOTION,
  GD_RING_SIZES,
  gdArcDash,
  gdArcInBoxUnits,
  gdArcOffset,
  gdRingDiameter,
  gdRingFigure,
  gdRingFigureText,
  gdRingLabel,
  gdRingSegments,
  gdRingStroke,
} from './gd-ring-maths';

const doc = docSection('### 9.5');
const row = (name: string, nth = 0) => {
  const r = docTableRows(doc, name)[nth];
  if (r === undefined) throw new Error(`no ${name} row`);
  return r;
};

describe('sizes match the doc table', () => {
  it('small, medium and large diameters and strokes', () => {
    for (const [name, key] of [
      ['Small', 'small'],
      ['Medium', 'medium'],
      ['Large', 'large'],
    ] as const) {
      const cells = row(name);
      expect(cells[2]).toBe(String(GD_RING_SIZES[key].diameter));
      expect(cells[3]).toMatch(new RegExp(`^${GD_RING_SIZES[key].stroke} `));
    }
  });
  it('the drawn stroke is the 44-unit stroke scaled (computed 8.2, 6 px)', () => {
    expect(gdRingStroke('large', 120)).toBeCloseTo(8.18, 1);
    expect(gdRingStroke('medium', 88)).toBe(6);
    expect(gdRingStroke('small', 44)).toBe(3);
    expect(row('Hero')[3]).toContain('1.1');
    expect(gdRingStroke('heroPhone', 208)).toBeCloseTo(5.2, 1);
    expect(gdRingStroke('heroDesktop', 224)).toBeCloseTo(5.6, 1);
  });
  // Today design.md 2.5: "52 px ... stroke 3 in 44 units (computed 3.5 px); figure 20 px display 650, 16 px
  // with −.02em for three characters, 13 px with −.02em for four".
  it('the header ring of 1024 to 1167: 52 px, stroke 3 in 44 units, figures 20, 16 and 13', () => {
    expect(gdRingDiameter('header', 800)).toBe(52);
    expect(gdRingStroke('header', 52)).toBeCloseTo(3.5, 1);
    expect(gdRingFigure('header', '42', 52)).toEqual({ fontSize: 20, tracking: 0 });
    expect(gdRingFigure('header', '123', 52)).toEqual({ fontSize: 16, tracking: -0.02 });
    expect(gdRingFigure('header', '1.0k', 52)).toEqual({ fontSize: 13, tracking: -0.02 });
  });
  it('hero diameters are min(max, 26dvh)', () => {
    expect(row('Hero', 0)[2]).toContain('min(208px, 26dvh)');
    expect(row('Hero', 1)[2]).toContain('min(224px, 26dvh)');
    expect(gdRingDiameter('heroPhone', 1000)).toBe(208);
    expect(gdRingDiameter('heroPhone', 600)).toBe(156);
    expect(gdRingDiameter('heroDesktop', 1000)).toBe(224);
    expect(gdRingDiameter('small', 300)).toBe(44);
  });
  it('figure sizes and ratios', () => {
    expect(row('Small')[4]).toContain('16 px');
    expect(row('Medium')[4]).toContain('40 px');
    expect(row('Large')[4]).toContain('56 px');
    expect(row('Hero', 0)[4]).toContain('.365');
    expect(row('Hero', 1)[4]).toContain('.464');
    expect(gdRingFigure('heroPhone', '5', 208).fontSize).toBeCloseTo(75.9, 1);
    expect(gdRingFigure('heroDesktop', '5', 224).fontSize).toBeCloseTo(103.9, 1);
  });
});

describe('the digit rule', () => {
  it('writes thousands with one decimal', () => {
    expect(gdRingFigureText(7)).toBe('7');
    expect(gdRingFigureText(42)).toBe('42');
    expect(gdRingFigureText(999)).toBe('999');
    expect(gdRingFigureText(1000)).toBe('1.0k');
    expect(gdRingFigureText(1550)).toBe('1.5k');
  });
  it('rejects a count that is not a whole number', () => {
    expect(() => gdRingFigureText(-1)).toThrow();
    expect(() => gdRingFigureText(2.5)).toThrow();
  });
  it('phone ring: 16, 13 then 11 px, tightened to -.02em', () => {
    expect(gdRingFigure('small', '42', 44)).toEqual({ fontSize: 16, tracking: 0 });
    expect(gdRingFigure('small', '123', 44)).toEqual({ fontSize: 13, tracking: -0.02 });
    expect(gdRingFigure('small', '1.0k', 44)).toEqual({ fontSize: 11, tracking: -0.02 });
  });
  it('the doc names the rule and the 120 and 88 px sizes', () => {
    expect(doc).toContain('three digits at 13 px with `−.02em`');
    expect(doc).toContain('"1.0k", four characters) at 11 px');
    expect(doc).toContain(
      'The 120 px ring: 56 px, then 45 px for three digits, then "1.0k" at 38 px',
    );
    expect(doc).toContain('The 88 px ring: 40, 32, 28 px');
  });
  it('120 and 88 px rings use those sizes and keep -.03em', () => {
    expect(gdRingFigure('large', '1', 120)).toEqual({ fontSize: 56, tracking: -0.03 });
    expect(gdRingFigure('large', '100', 120).fontSize).toBe(45);
    expect(gdRingFigure('large', '1.0k', 120).fontSize).toBe(38);
    expect(gdRingFigure('medium', '100', 88).fontSize).toBe(32);
    expect(gdRingFigure('medium', '1.0k', 88).fontSize).toBe(28);
  });
  it('hero: its size times .81 and .69', () => {
    const full = gdRingFigure('heroPhone', '1', 208).fontSize;
    expect(gdRingFigure('heroPhone', '100', 208).fontSize).toBeCloseTo(full * 0.81, 6);
    expect(gdRingFigure('heroPhone', '1.0k', 208).fontSize).toBeCloseTo(full * 0.69, 6);
  });
});

describe('the arc', () => {
  it('offset is 100 - 100 x done / total', () => {
    expect(doc).toContain('`stroke-dashoffset = 100 - 100 × done / total`');
    expect(gdArcOffset(0, 5)).toBe(100);
    expect(gdArcOffset(2, 8)).toBe(75);
    expect(gdArcOffset(5, 5)).toBe(0);
  });
  it('a total of 0 is empty and done past total stops at full', () => {
    expect(gdArcOffset(0, 0)).toBe(100);
    expect(gdArcOffset(9, 5)).toBe(0);
    expect(() => gdArcOffset(-1, 5)).toThrow();
  });
  it('a full ring sets the dash array to 102', () => {
    expect(doc).toContain('sets the dash array to 102');
    expect(gdArcDash(4, 5)).toBe(100);
    expect(gdArcDash(5, 5)).toBe(102);
    expect(gdArcDash(0, 0)).toBe(100);
  });
  it('in box units the same fractions run along the circumference', () => {
    expect(GD_RING_CIRCUMFERENCE).toBeCloseTo(119.38, 2);
    expect(gdArcInBoxUnits(2, 8).offset).toBeCloseTo(GD_RING_CIRCUMFERENCE * 0.75, 6);
    expect(gdArcInBoxUnits(5, 5).dash).toBeCloseTo(GD_RING_CIRCUMFERENCE * 1.02, 6);
  });
  it('the label', () => expect(gdRingLabel(3, 8)).toBe('3 of 8 check-ins done this week'));
});

describe('bump and bloom', () => {
  it('segments match the doc (161 + 299, 225 + 675, hero 210 + 490, 350 + 1050)', () => {
    expect(doc).toContain(
      'the bump 1 → 1.16 over 161 ms then back over 299 ms; the bloom 0 → .85 over 225 ms then out over 675 ms',
    );
    expect(doc).toContain(
      'scale 1.04 at 30% over 700 ms (210 ms up, 490 back), bloom 1400 ms (350 up, 1050 out)',
    );
    expect(gdRingSegments(false)).toEqual({ bump: [161, 299], bloom: [225, 675] });
    expect(gdRingSegments(true)).toEqual({ bump: [210, 490], bloom: [350, 1050] });
  });
  it('arc 620 ms, stroke 390 ms, bloom reaches .85 and sits 70% out', () => {
    expect(doc).toContain('The arc moves over 620 ms');
    expect(doc).toContain('stroke width changes over 390 ms');
    expect(doc).toContain('`inset: -70%`');
    expect(GD_RING_MOTION).toMatchObject({ arcMs: 620, strokeMs: 390, bloomInset: 0.7 });
  });
});
