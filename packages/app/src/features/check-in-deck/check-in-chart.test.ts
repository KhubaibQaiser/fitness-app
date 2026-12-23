import { describe, expect, it, vi } from 'vitest';
import { checkInChart } from './check-in-chart';

vi.mock('@gymos/ui', async () => await import('../../../../ui/src/glass-deck/gd-chart-model'));

const NOW = new Date(2026, 11, 7, 12);
const points = [
  { date: '2026-11-16', kg: 84.9 },
  { date: '2026-11-23', kg: 84.3 },
  { date: '2026-12-07', kg: 83.3 },
];

describe("the check-in's weight graph (design 5.4, ruled O521)", () => {
  it('is the shared chart in time, with a date per weigh-in and the planned pace', () => {
    const m = checkInChart(points, -0.5, 'kg', NOW);
    expect(m?.line.map((p) => Math.round(p[0]))).toEqual([0, 33, 100]);
    expect(m?.dates.map((d) => d.text)).toEqual(['16 Nov', '23 Nov', '7 Dec']);
    expect(m?.pace).toBeDefined();
    expect(m?.name).toBe(
      'Weight at the last 3 check-ins, from Mon 16 Nov to Mon 7 Dec, from 84.9 to 83.3 kilograms, against the planned path',
    );
  });
  it('prints the axis in pounds for a coach who uses them', () => {
    const m = checkInChart(points, null, 'lb', NOW);
    expect(m?.scale.low).toBeCloseTo(183.6, 1);
    expect(m?.name).toContain('from 187.2 to 183.6 pounds');
  });
  it('without a planned pace neither draws nor names one', () => {
    const m = checkInChart(points, null, 'kg', NOW);
    expect(m?.pace).toBeUndefined();
    expect(m?.name).toBe(
      'Weight at the last 3 check-ins, from Mon 16 Nov to Mon 7 Dec, from 84.9 to 83.3 kilograms',
    );
  });
  it('is not drawn under two weigh-ins', () => {
    expect(checkInChart(points.slice(0, 1), -0.5, 'kg', NOW)).toBeNull();
  });
});
