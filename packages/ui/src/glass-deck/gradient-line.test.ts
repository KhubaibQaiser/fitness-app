import { describe, expect, it } from 'vitest';
import { cssGradientLine } from './gradient-line';

describe('cssGradientLine', () => {
  it('runs top to bottom at 180deg across the full height', () => {
    const l = cssGradientLine(180, 100, 200);
    expect([l.x1, l.y1, l.x2, l.y2].map(Math.round)).toEqual([50, 0, 50, 200]);
  });
  it('runs corner to corner at 135deg in a square, and passes through the centre at 140deg', () => {
    const sq = cssGradientLine(135, 100, 100);
    expect([sq.x1, sq.y1, sq.x2, sq.y2].map((v) => Math.round(v) + 0)).toEqual([0, 0, 100, 100]);
    const l = cssGradientLine(140, 300, 120);
    expect((l.x1 + l.x2) / 2).toBeCloseTo(150);
    expect((l.y1 + l.y2) / 2).toBeCloseTo(60);
    expect(l.x2).toBeGreaterThan(l.x1);
    expect(l.y2).toBeGreaterThan(l.y1);
  });
});
