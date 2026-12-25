import { describe, expect, it } from 'vitest';
import { docSection } from './doc-section';
import {
  GD_CHART,
  GD_HALO_OPACITY,
  gdAreaPath,
  gdChartCaption,
  gdChartLatest,
  gdChartMode,
  gdChartName,
  gdChartNote,
  gdChartPixels,
  gdChartPoints,
  gdChartTicks,
  gdChartWeights,
  gdDateShown,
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
  it('one accessible name with the first and last dates, none for the no-data states', () => {
    expect(doc).toContain(
      '"Weight over the last N weigh-ins, {first date} to {last date}: X to Y kilograms"',
    );
    expect(
      gdChartName([
        { kg: 81.04, date: '22 Oct' },
        { kg: 80, date: '29 Oct' },
        { kg: 79.96, date: '10 Dec' },
      ]),
    ).toBe('Weight over the last 3 weigh-ins, 22 Oct to 10 Dec: 81.0 to 80.0 kilograms');
    const ten = Array.from({ length: 10 }, (_, i) => ({ kg: 70 + i, date: `${i + 1} Dec` }));
    expect(gdChartName(ten)).toBe(
      'Weight over the last 8 weigh-ins, 3 Dec to 10 Dec: 72.0 to 79.0 kilograms',
    );
    const pounds = { label: 'lb', spoken: 'pounds', perKg: 1 / 0.45359237 } as const;
    expect(gdChartName(ten, pounds)).toBe(
      'Weight over the last 8 weigh-ins, 3 Dec to 10 Dec: 158.7 to 174.2 pounds',
    );
    expect(gdChartLatest(ten, pounds)).toBe('174.2 lb');
    expect(gdChartLatest(ten)).toBe('79.0 kg');
    expect(gdChartName([{ kg: 80, date: '1 Dec' }])).toBeNull();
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

describe('axes numbers match the doc', () => {
  it('gutter, axis room, ticks and label gap', () => {
    expect(doc).toContain(`a ${GD_CHART.axes.gutter} px label column`);
    expect(doc).toContain(`${GD_CHART.axes.xAxis} px under the plot`);
    expect(doc).toContain(`${GD_CHART.axes.tick} px tick`);
    expect(doc).toContain(`at least ${GD_CHART.axes.labelGap} px apart`);
    expect(doc).toContain(`under ${GD_CHART.axes.minTickGap} px`);
    expect(doc).toContain(GD_CHART.axes.steps.join(', '));
    expect(doc).toContain(
      'even on a plot too narrow for both, so the 6 px rule applies to the dates between them',
    );
    expect(doc).not.toContain('"Last 8 weigh-ins, from {first} to {last} kilograms"');
    expect(doc).toContain(
      '"Weight over the last 8 weigh-ins, {first date} to {last date}: X to Y kilograms"',
    );
  });
});

describe('gdChartTicks (kg ticks on the y axis)', () => {
  const H = 90;
  it('picks the smallest step giving 2 to 4 ticks at least 18 px apart (the prototype cases)', () => {
    expect(gdChartTicks([86.4, 85.9, 86.1, 85.2, 84.8, 84.9, 84.1, 83.6], H)).toEqual({
      values: [84, 85, 86],
      decimals: 0,
    });
    expect(gdChartTicks([108.2, 107.6, 107.9, 106.8, 106.1, 105.7, 105.2, 104.6], H)).toEqual({
      values: [105, 106, 107, 108],
      decimals: 0,
    });
    expect(gdChartTicks([84.2, 84.3, 84.1, 84.4, 84.2, 84.3, 84.2, 84.3], H)).toEqual({
      values: [84.2, 84.4, 84.6, 84.8],
      decimals: 1,
    });
    expect(gdChartTicks([79.2, 78.6, 78.9], H)).toEqual({
      values: [78.8, 79, 79.2],
      decimals: 1,
    });
    expect(gdChartTicks([92.4, 91.7], H)).toEqual({
      values: [91.8, 92, 92.2, 92.4],
      decimals: 1,
    });
  });
  it('keeps every tick inside the plot and 18 px or more apart, at Today and Clients heights', () => {
    for (const h of [54, 90, 128, 300]) {
      const w = [86.4, 85.9, 86.1, 85.2, 84.8, 84.9, 84.1, 83.6];
      const { values } = gdChartTicks(w, h);
      expect(values.length).toBeGreaterThanOrEqual(2);
      expect(values.length).toBeLessThanOrEqual(4);
      const lo = Math.min(...w);
      const span = Math.max(Math.max(...w) - lo, 0.8);
      const ys = values.map((v) => ((8 + (1 - (v - lo) / span) * 84) / 100) * h);
      ys.forEach((y, i) => {
        expect(y).toBeGreaterThanOrEqual(8 - 1e-6);
        expect(y).toBeLessThanOrEqual(h - 8 + 1e-6);
        if (i > 0) expect(Math.abs(y - (ys[i - 1] ?? 0))).toBeGreaterThanOrEqual(18 - 1e-6);
      });
    }
  });
  it('falls back to the lowest and highest weight on a plot too short for any step', () => {
    expect(gdChartTicks([80.04, 81.26], 26)).toEqual({ values: [80.04, 81.26], decimals: 1 });
  });
  it('never returns two labels that print the same text', () => {
    for (const w of [
      [70, 70, 70],
      [70, 70.01],
    ]) {
      const { values, decimals } = gdChartTicks(w, 40);
      const text = values.map((v) => v.toFixed(decimals));
      expect(new Set(text).size).toBe(text.length);
    }
    expect(gdChartTicks([70, 70, 70], 40).values).toEqual([70]);
  });
  it('uses the latest eight and refuses bad input', () => {
    expect(gdChartTicks([200, 200, 86.4, 85.9, 86.1, 85.2, 84.8, 84.9, 84.1, 83.6], 90)).toEqual(
      gdChartTicks([86.4, 85.9, 86.1, 85.2, 84.8, 84.9, 84.1, 83.6], 90),
    );
    expect(() => gdChartTicks([80], 90)).toThrow();
    expect(() => gdChartTicks([80, 81], 0)).toThrow();
  });
});

describe('gdDateShown (a date per weigh-in; first and last always, the rest thinned evenly)', () => {
  const at = (n: number, width: number) =>
    Array.from({ length: n }, (_, i) => (n === 1 ? 0 : (i / (n - 1)) * width));
  const labels = (n: number) => Array.from({ length: n }, (_, i) => `${i + 1} Nov`);
  const shown = (n: number, width: number, w = 36) =>
    gdDateShown(labels(n), at(n, width), Array<number>(n).fill(w)).flatMap((s, i) =>
      s ? [i] : [],
    );
  it('shows every date when they fit (2 to 8 weigh-ins on the Clients plot, 332 px)', () => {
    for (let n = 2; n <= 8; n += 1) expect(shown(n, 332)).toEqual(labels(n).map((_, i) => i));
  });
  it('thins evenly between the first and the last on the phone plot (266 px)', () => {
    expect(shown(8, 266)).toEqual([0, 2, 5, 7]);
    expect(shown(7, 266)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
  it('keeps the first and the last on every narrow plot, 2 to 8 weigh-ins', () => {
    for (let n = 2; n <= 8; n += 1) {
      const s = shown(n, 80);
      expect(s[0]).toBe(0);
      expect(s[s.length - 1]).toBe(n - 1);
      expect(s.length).toBe(2);
    }
    expect(shown(2, 10)).toEqual([0, 1]);
    expect(shown(5, 150)).toEqual([0, 2, 4]);
  });
  it('always shows the first and last, and keeps the 6 px gap between the shown dates in between', () => {
    for (let n = 2; n <= 8; n += 1) {
      for (let width = 60; width <= 400; width += 20) {
        const xs = at(n, width);
        const s = shown(n, width);
        expect(s[0]).toBe(0);
        expect(s[s.length - 1]).toBe(n - 1);
        // The ends may crowd each other on a narrow plot; every other neighbouring pair keeps the gap.
        s.slice(0, -1).forEach((a, k) => {
          const b = s[k + 1] ?? 0;
          if (k === 0 && b === n - 1 && s.length === 2) return;
          expect((xs[b] ?? 0) - 18 - ((xs[a] ?? 0) + 18)).toBeGreaterThanOrEqual(
            GD_CHART.axes.labelGap,
          );
        });
      }
    }
  });
  it('labels only the later of two weigh-ins on one date, both keep their place', () => {
    const r = gdDateShown(['1 Dec', '1 Dec', '3 Dec'], [0, 100, 200], [36, 36, 36]);
    expect(r).toEqual([false, true, true]);
    expect(gdDateShown(['1 Dec', '1 Dec'], [0, 200], [36, 36])).toEqual([false, true]);
  });
  it('refuses lists of different lengths', () => {
    expect(() => gdDateShown(['1 Dec'], [0, 1], [36])).toThrow();
  });
});
