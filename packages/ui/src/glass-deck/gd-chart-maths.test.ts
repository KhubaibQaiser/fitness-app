import { describe, expect, it } from 'vitest';
import { docSection } from './doc-section';
import {
  GD_CHART,
  GD_HALO_OPACITY,
  gdAreaPath,
  gdChartCaption,
  gdChartMode,
  gdChartName,
  gdChartNote,
  gdChartPixels,
  gdChartPoints,
  gdChartWeights,
  gdHaloColor,
  gdLinePath,
  gdPolylineLength,
} from './gd-chart-maths';

const doc = docSection('### 9.18');

describe('numbers match the doc', () => {
  it('geometry, strokes, dot and draw-in', () => {
    expect(doc).toContain('`y = 8 + (1 - (w[i] - lo) / span) × 84`');
    expect(doc).toContain('`span = max(hi - lo, .8)`');
    expect(doc).toContain('stroke 1.5 px `ink`');
    expect(doc).toContain('8 × 8 round');
    expect(doc).toContain('a 4 px halo');
    expect(doc).toContain('margin `8px 4px 0 0`');
    expect(doc).toContain('opacity .12 at the top');
    expect(doc).toContain(`over ${GD_CHART.drawMs} ms on \`out\``);
    expect(doc).toContain(`starting ${GD_CHART.drawDelayMs} ms after`);
    expect(doc).toContain(
      `inset(-${GD_CHART.clipPad}px 100% -${GD_CHART.clipPad}px -${GD_CHART.clipPad}px)`,
    );
  });
  it('the no-data state', () => {
    expect(doc).toContain(`height ${GD_CHART.noData.height}, margin \`8px 0 0 0\``);
    expect(doc).toContain(`opacity .45`);
    expect(doc).toContain('padding `2px 12px`, radius 10');
    expect(doc).toContain('"No weigh-ins yet" with none; "One weigh-in so far" with one');
  });
});

describe('modes', () => {
  it('0 is none, 1 is one, 2 and more a trend', () => {
    expect(gdChartMode(0)).toBe('none');
    expect(gdChartMode(1)).toBe('one');
    expect(gdChartMode(2)).toBe('trend');
    expect(gdChartMode(40)).toBe('trend');
    expect(() => gdChartMode(-1)).toThrow();
  });
  it('words', () => {
    expect(gdChartNote('none')).toBe('No weigh-ins yet');
    expect(gdChartNote('one')).toBe('One weigh-in so far');
  });
});

describe('points', () => {
  it('spaces by index and keeps 8% above and below', () => {
    const p = gdChartPoints([80, 82, 84]);
    expect(p.map((q) => q.x)).toEqual([0, 50, 100]);
    expect(p[0]?.y).toBeCloseTo(92, 6);
    expect(p[2]?.y).toBeCloseTo(8, 6);
  });
  it('a flat run uses the .8 kg span, so it does not fill the height', () => {
    const p = gdChartPoints([80, 80.2]);
    expect(p[0]?.y).toBeCloseTo(92, 6);
    expect(p[1]?.y).toBeCloseTo(8 + (1 - 0.25) * 84, 6);
  });
  it('draws two to eight points and keeps the latest eight', () => {
    expect(gdChartPoints([1, 2])).toHaveLength(2);
    const ten = Array.from({ length: 10 }, (_, i) => 70 + i);
    expect(gdChartWeights(ten)).toEqual([72, 73, 74, 75, 76, 77, 78, 79]);
    expect(gdChartPoints(ten)).toHaveLength(8);
  });
  it('refuses fewer than two or a bad weight', () => {
    expect(() => gdChartPoints([80])).toThrow();
    expect(() => gdChartPoints([80, Number.NaN])).toThrow();
  });
  it('pixel paths', () => {
    const px = gdChartPixels(
      [
        { x: 0, y: 50 },
        { x: 100, y: 100 },
      ],
      200,
      80,
    );
    expect(px).toEqual([
      { x: 0, y: 40 },
      { x: 200, y: 80 },
    ]);
    expect(gdLinePath(px)).toBe('M0 40 L200 80');
    expect(gdAreaPath(px, 200, 80)).toBe('M0 40 L200 80 L200 80 L0 80 Z');
    expect(
      gdPolylineLength([
        { x: 0, y: 0 },
        { x: 3, y: 4 },
        { x: 3, y: 10 },
      ]),
    ).toBe(11);
  });
});

describe('caption and name', () => {
  it('counts what is drawn', () => {
    expect(gdChartCaption(2)).toBe('Last 2 weigh-ins');
    expect(gdChartCaption(7)).toBe('Last 7 weigh-ins');
    expect(gdChartCaption(8)).toBe('Last 8 weigh-ins');
    expect(gdChartCaption(30)).toBe('Last 8 weigh-ins');
    expect(gdChartCaption(1)).toBe('Weigh-ins');
    expect(gdChartCaption(0)).toBe('Weigh-ins');
  });
  it('one accessible name, none for the no-data states', () => {
    expect(doc).toContain('"Weight over the last N weigh-ins, from X to Y kilograms"');
    expect(gdChartName([81.04, 80, 79.96])).toBe(
      'Weight over the last 3 weigh-ins, from 81.0 to 80.0 kilograms',
    );
    expect(gdChartName([80])).toBeNull();
    expect(gdChartName([])).toBeNull();
  });
});

describe('the end dot halo', () => {
  it('is the colour at 20%', () => {
    expect(doc).toContain('mixed 20% with transparent');
    expect(gdHaloColor('#a12f18')).toBe('rgb(161,47,24)');
    expect(GD_HALO_OPACITY).toBe(0.2);
    expect(() => gdHaloColor('red')).toThrow();
  });
});
