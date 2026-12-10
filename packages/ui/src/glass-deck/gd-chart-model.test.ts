import { describe, expect, it } from 'vitest';
import { gdChartTicks, gdChartTicksFor } from './gd-chart-maths';
import { gdChartModelMix, type GdChartModel, type GdPct } from './gd-chart-model';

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
