import { describe, expect, it } from 'vitest';
import { gdChartTicks, gdChartTicksFor } from './gd-chart-maths';
import {
  GD_CHART_CHECK_IN_MARKS_MAX,
  gdChartCheckInMarks,
  gdChartModelMix,
  gdPacedChartModel,
  type GdChartModel,
  type GdPct,
} from './gd-chart-model';

const at = (x: number, y: number): GdPct => [x, y];
const model = (o: Partial<GdChartModel>): GdChartModel => ({
  scale: { lo: 80, span: 4, low: 80, high: 84 },
  line: [at(0, 10), at(100, 90)],
  dot: at(100, 90),
  goalY: 50,
  goalOpacity: 1,
  goalLabel: 'Goal 82.0 kg',
  planned: [at(100, 90), at(100, 90)],
  fromHere: [at(100, 90), at(100, 90)],
  marks: [at(100, 90), at(100, 90), at(100, 90)],
  goalDot: at(100, 90),
  journey: 0,
  dates: [{ x: 0, text: '1 Nov' }],
  name: 'a',
  ...o,
});

describe('gdChartModelMix (the client page chart tween, shared 10.11)', () => {
  it('moves every drawn value together and takes the words of the new chart', () => {
    const a = model({});
    const b = model({
      scale: { lo: 70, span: 20, low: 70, high: 90 },
      line: [at(0, 30), at(50, 50)],
      dot: at(50, 50),
      goalY: 10,
      journey: 1,
      planned: [at(0, 0), at(100, 100)],
      dates: [{ x: 10, text: '2 Nov' }],
      name: 'b',
    });
    const h = gdChartModelMix(a, b, 0.5);
    expect(h.line).toEqual([at(0, 20), at(75, 70)]);
    expect(h.dot).toEqual(at(75, 70));
    expect(h.goalY).toBe(30);
    expect(h.journey).toBe(0.5);
    expect(h.planned).toEqual([at(50, 45), at(100, 95)]);
    expect(h.scale).toEqual({ lo: 75, span: 12, low: 70, high: 90 });
    expect(h.dates).toBe(b.dates);
    expect(h.name).toBe('b');
    expect(gdChartModelMix(a, b, 1)).toEqual({ ...b, scale: b.scale });
  });
  it('a goal line that appears takes its new height and fades in; one that goes fades where it was', () => {
    const none = model({ goalY: 0, goalOpacity: 0, goalLabel: '' });
    const some = model({ goalY: 40 });
    expect(gdChartModelMix(none, some, 0.25)).toMatchObject({ goalY: 40, goalOpacity: 0.25 });
    expect(gdChartModelMix(some, none, 0.25)).toMatchObject({
      goalY: 40,
      goalOpacity: 0.75,
      goalLabel: 'Goal 82.0 kg',
    });
  });
  it('refuses lines of different lengths', () => {
    expect(() => gdChartModelMix(model({}), model({ line: [at(0, 0)] }), 0.5)).toThrow();
  });
});

describe('gdChartTicksFor (ticks for a scale given outright)', () => {
  it('matches gdChartTicks for the weights’ own scale', () => {
    const w = [86.4, 85.9, 86.1, 85.2, 84.8, 84.9, 84.1, 83.6];
    expect(gdChartTicksFor({ lo: 83.6, span: 86.4 - 83.6, low: 83.6, high: 86.4 }, 90)).toEqual(
      gdChartTicks(w, 90),
    );
  });
  it('spans a scale stretched to a goal, and refuses a bad scale', () => {
    expect(gdChartTicksFor({ lo: 70, span: 14, low: 70, high: 84 }, 176).values).toEqual([
      70, 75, 80,
    ]);
    expect(() => gdChartTicksFor({ lo: 70, span: 0, low: 70, high: 70 }, 90)).toThrow();
  });
});

describe("the client page's Progress layers (client page 5.8), off unless given", () => {
  it("takes the new chart's check-in marks, today, the check-in in hand and the weave at once", () => {
    const b = model({
      checkIns: [at(0, 10), at(100, 90)],
      visits: [at(50, 50)],
      planTicks: [25],
      today: 80,
      inHand: { at: at(0, 10), opacity: 1 },
      weave: { nodes: [0, 100], gaps: [], tail: null },
    });
    const h = gdChartModelMix(model({}), b, 0.5);
    expect(h.checkIns).toEqual(b.checkIns);
    expect(h.visits).toEqual(b.visits);
    expect(h.planTicks).toEqual([25]);
    expect(h.today).toBe(80);
    expect(h.inHand).toEqual(b.inHand);
    expect(h.weave).toEqual(b.weave);
  });

  it('keeps a chart without them as it was, quarter marks included', () => {
    const h = gdChartModelMix(model({}), model({}), 0.5);
    expect(h.checkIns).toBeUndefined();
    expect(h.weave).toBeUndefined();
    expect(h.marks).toHaveLength(3);
  });

  it('leaves the quarter marks out when the new chart has none (Progress draws no quarter marks)', () => {
    const { marks: _drop, ...rest } = model({});
    expect(gdChartModelMix(model({}), rest, 0.5).marks).toBeUndefined();
  });

  it('marks every check-in up to 26, and none past that (the weave carries them)', () => {
    const pts = (n: number) => Array.from({ length: n }, (_, i) => at(i, 50));
    expect(GD_CHART_CHECK_IN_MARKS_MAX).toBe(26);
    expect(gdChartCheckInMarks(pts(26))).toHaveLength(26);
    expect(gdChartCheckInMarks(pts(27))).toEqual([]);
  });
});

describe('gdPacedChartModel (shared 9.18, one chart with settings: weigh-ins in time and the planned pace)', () => {
  const weighIns = [
    { day: 0, kg: 80, date: '16 Nov' },
    { day: 7, kg: 79.8, date: '23 Nov' },
    { day: 28, kg: 79, date: '14 Dec' },
  ];
  const paced = (o: Partial<Parameters<typeof gdPacedChartModel>[0]> = {}) =>
    gdPacedChartModel({ weighIns, weeklyKg: -0.5, unitsPerKg: 1, name: 'a', ...o });

  it('places the weigh-ins in time and runs the pace from the first of them to the last day', () => {
    const m = paced();
    expect(m?.line.map((p) => p[0])).toEqual([0, 25, 100]);
    expect(m?.dot).toEqual(m?.line[2]);
    expect(m?.scale).toMatchObject({ lo: 78, span: 2 });
    expect(m?.pace).toEqual([at(0, 8), at(100, 92)]);
    expect(m).toMatchObject({ journey: 0, goalOpacity: 0, name: 'a' });
  });
  it('gives every weigh-in its date, the last one ending at the plot edge', () => {
    expect(paced()?.dates).toEqual([
      { x: 0, text: '16 Nov' },
      { x: 25, text: '23 Nov' },
      { x: 100, text: '14 Dec', align: 'end' },
    ]);
  });
  it('without a pace draws no pace line and scales to the weigh-ins alone', () => {
    const m = paced({ weeklyKg: null });
    expect(m?.pace).toBeUndefined();
    expect(m?.scale).toMatchObject({ lo: 79, span: 1 });
  });
  it("puts the axis in the coach's unit and leaves the drawing where it was", () => {
    const m = paced({ unitsPerKg: 2 });
    expect(m?.scale).toEqual({ lo: 156, span: 4, low: 156, high: 160 });
    expect(m?.line).toEqual(paced()?.line);
  });
  it('is null under two weigh-ins', () => {
    expect(paced({ weighIns: weighIns.slice(0, 1) })).toBeNull();
    expect(paced({ weighIns: [] })).toBeNull();
  });
});
