import { describe, expect, it } from 'vitest';
import { designDoc } from './doc-tables';
import { GD_SPRINGS } from './gd-motion';
import {
  GD_OPEN_MOVE,
  gdMoveBoxToInsets,
  gdMoveFrames,
  gdMoveLensHoldMs,
  gdMovePageBox,
} from './gd-open-move';

const doc = designDoc();
const has = (text: string) => expect(doc).toContain(text);

describe('the open-client move against doc 9.20', () => {
  it('runs on the layout spring, 492 ms, radius 20 to 28 on the phone', () => {
    has('on the layout spring (492 ms');
    has("From the tapped row's box, radius 20, to the page box");
    expect(GD_OPEN_MOVE.spring).toBe(GD_SPRINGS.layout);
    expect(GD_OPEN_MOVE.radius).toEqual({ row: 20, page: 28 });
  });
  it('the page box: phone inset safe-t + 8, 16, safe-b + 92 (358 x 744 at 390x844); desktop 0 from the stage left, 24 below (876 x 888 at 1440x1000)', () => {
    has('`inset: safe-t + 8px, 16px, safe-b + 92px`; measured 16, 8, 358 × 744 at 390x844');
    has(
      '`left: 0`, `right: max(0px, 100% - 900px)`, `bottom: 24px` of the stage; measured 532, 88, 876 × 888',
    );
    expect(gdMovePageBox('phone', { width: 390, height: 844 }, { top: 0, bottom: 0 }, 0)).toEqual({
      top: 8,
      start: 16,
      end: 16,
      bottom: 92,
    });
    expect(gdMovePageBox('phone', { width: 390, height: 844 }, { top: 47, bottom: 34 }, 0)).toEqual(
      {
        top: 55,
        start: 16,
        end: 16,
        bottom: 126,
      },
    );
    expect(
      gdMovePageBox('desktop', { width: 876, height: 1000 }, { top: 0, bottom: 0 }, 88),
    ).toEqual({
      top: 88,
      start: 0,
      end: 0,
      bottom: 24,
    });
    expect(
      gdMovePageBox('desktop', { width: 1200, height: 1000 }, { top: 0, bottom: 0 }, 88).end,
    ).toBe(300);
  });
  it('a box in the stage is its four insets', () => {
    expect(
      gdMoveBoxToInsets({ x: 24, y: 216, width: 342, height: 68 }, { width: 390, height: 844 }),
    ).toEqual({ top: 216, start: 24, end: 24, bottom: 560 });
  });
  it('open on the phone: content 0 to 1 by 35%, then 1', () => {
    has('opacity 0 → 1 by 35% of the move, then 1 (`linear`, 492 ms)');
    expect(gdMoveFrames('open', 'phone').content).toEqual([
      { offset: 0, opacity: 0 },
      { offset: 0.35, opacity: 1 },
      { offset: 1, opacity: 1 },
    ]);
    expect(gdMoveFrames('open', 'phone').card).toBeNull();
  });
  it('back on the phone: content 1 to 0 by 45%; the card holds 1 to 75% then fades to 0', () => {
    has('Content opacity 1 → 0 by 45%, then 0');
    has("The card's own opacity holds 1 to 75%, then fades to 0 by the end");
    expect(gdMoveFrames('back', 'phone').content).toEqual([
      { offset: 0, opacity: 1 },
      { offset: 0.45, opacity: 0 },
      { offset: 1, opacity: 0 },
    ]);
    expect(gdMoveFrames('back', 'phone').card).toEqual([
      { offset: 0, opacity: 1 },
      { offset: 0.75, opacity: 1 },
      { offset: 1, opacity: 0 },
    ]);
  });
  it('desktop: content and card keep opacity 1, open and back', () => {
    has('the content and the card keep opacity 1 (no fade on back)');
    for (const d of ['open', 'back'] as const) {
      expect(gdMoveFrames(d, 'desktop')).toEqual({ content: null, card: null });
    }
  });
  it('the list column fades over 240 ms; reduced motion: open fades in over 120 ms, back is a cut', () => {
    has('the list column fades out (opacity 0 over 240 ms');
    has('open is the page fading in (opacity 0 → 1, 120 ms `linear`) and back is a cut');
    expect(GD_OPEN_MOVE.listFadeMs).toBe(240);
    expect(GD_OPEN_MOVE.reducedOpenFadeMs).toBe(120);
  });
  it('the lens waits under the row 492 + 700 ms after back (900 ms under reduced motion); desktop has none', () => {
    has('which waits under the row for 492 + 700 ms');
    has('the lens then shows under the row for 900 ms');
    expect(gdMoveLensHoldMs('phone', false)).toBe(492 + 700);
    expect(gdMoveLensHoldMs('phone', true)).toBe(900);
    expect(gdMoveLensHoldMs('desktop', false)).toBe(0);
  });
  it('rejects a stage with no size', () => {
    expect(() =>
      gdMoveBoxToInsets({ x: 0, y: 0, width: 1, height: 1 }, { width: 0, height: 0 }),
    ).toThrow();
  });
});
