import { describe, expect, it, vi } from 'vitest';
import {
  dealStart,
  depthPlace,
  flightFrom,
  flyOffset,
  glintStops,
  NUDGE,
  shadowShift,
  turnDegrees,
} from './today-native-frames';

// `today-deck-layout` imports `@gymos/ui`, whose barrel pulls in React Native, which vitest cannot parse.
vi.mock('@gymos/ui', () => ({ gdBreakpoint: () => 'phone' }));

describe('native motion numbers (design.md 5.1, 5.6 to 5.8)', () => {
  it('places a card 36 px up and 5.5% smaller per step back', () => {
    expect(depthPlace(0)).toEqual({ y: -0, scale: 1 });
    expect(depthPlace(2)).toEqual({ y: -72, scale: 1 - 0.11 });
  });

  it('deals from 46% of the card height down at 94%', () => {
    expect(dealStart(442)).toEqual({ y: 442 * 0.46, scale: 0.94 });
  });

  it('turns from the side showing by half a turn the tapped way', () => {
    expect(turnDegrees(false, 1)).toEqual({ from: 0, to: 180 });
    expect(turnDegrees(false, -1)).toEqual({ from: 0, to: -180 });
    expect(turnDegrees(true, 1)).toEqual({ from: 180, to: 360 });
    expect(turnDegrees(true, -1)).toEqual({ from: 180, to: 0 });
  });

  it('mirrors the band of light and the shadow shift for a left turn', () => {
    expect(glintStops(1)).toEqual([-120, 60, 240]);
    expect(glintStops(-1)).toEqual([240, 60, -120]);
    expect(shadowShift(1)).toBe(-10);
    expect(shadowShift(-1)).toBe(10);
  });

  it('rocks the nudge to -15 then 3 degrees over 760 ms', () => {
    expect(NUDGE.deg).toEqual([0, -15, 3, 0]);
    expect(NUDGE.offsets).toEqual([0, 0.4, 0.8, 1]);
    expect(NUDGE.ms).toBe(760);
  });

  it('flies the ring back over the box it left, about the centre', () => {
    const header = { x: 270, y: 6, width: 44, height: 44 };
    const hero = { x: 91, y: 300, width: 208, height: 208 };
    const f = flightFrom(header, hero);
    expect(f.scale).toBeCloseTo(44 / 208);
    // The centre lands on the header ring's centre.
    expect(hero.x + hero.width / 2 + f.dx).toBe(292);
    expect(hero.y + hero.height / 2 + f.dy).toBe(28);
  });

  it("lands the done card's point at 50% across and 80% down on the ring", () => {
    const card = { x: 16, y: 248, width: 358, height: 442 };
    const ring = { x: 270, y: 6, width: 44, height: 44 };
    const o = flyOffset(card, ring);
    expect(card.x + card.width / 2 + o.x).toBe(292);
    expect(card.y + card.height * 0.8 + o.y).toBeCloseTo(28);
  });
});
