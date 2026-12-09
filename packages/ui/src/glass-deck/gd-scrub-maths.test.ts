import { describe, expect, it } from 'vitest';
import { designDoc } from './doc-tables';
import {
  GD_SCRUB,
  gdScrubDragTop,
  gdScrubEnabled,
  gdScrubJumpTop,
  gdScrubOnThumb,
  gdScrubRow,
  gdScrubStrip,
  gdScrubThumbY,
  gdScrubTrack,
  gdScrubWord,
} from './gd-scrub-maths';

const doc = designDoc();
const has = (text: string) => expect(doc).toContain(text);

describe('scrubber numbers against doc 9.19', () => {
  it('strip, thumb and bubble', () => {
    has('28 wide, `right: -8px`');
    has(
      '`right: 3px`, 4 × 44, radius 3, `ink-2` at opacity .8. Dragged: 6 wide, opacity 1, `lens` colour. Width, opacity and colour over 140 ms',
    );
    has('`right: 20px; top: 4px` beside the thumb, height 36, padding `0 14px`, radius 18');
    has('opacity 1 over 140 ms and scale 1 over 390 ms');
    has('(opacity 0, `scale: .8`)');
    expect(GD_SCRUB.strip).toMatchObject({ width: 28, end: -8, zIndex: 6 });
    expect(GD_SCRUB.thumb).toEqual({
      top: 0,
      end: 3,
      width: 4,
      dragWidth: 6,
      height: 44,
      radius: 3,
      opacity: 0.8,
      ms: 140,
    });
    expect(GD_SCRUB.bubble).toEqual({
      end: 20,
      top: 4,
      height: 36,
      padX: 14,
      radius: 18,
      hiddenScale: 0.8,
      fadeMs: 140,
      scaleMs: 390,
    });
  });
  it('shows on a list longer than 2.5 viewports, fades in over 240 ms, out 1400 ms after the last scroll', () => {
    has('Only when the list is longer than 2.5 viewports');
    has('it fades out 1400 ms after the last scroll');
    expect(GD_SCRUB.show).toEqual({ minViewports: 2.5, fadeMs: 240, hideAfterMs: 1400 });
  });
  it('the strip measured at 390x844 (636) and 1440x1000 (852)', () => {
    has('Measured 354, 116, 28 × 636 at 390x844 and 480, 132, 28 × 852 at 1440x1000');
    // The column is 832 tall at 390x844 (Clients 3.1) and 976 at 1440x1000 (3.2).
    expect(gdScrubStrip('phone', 832, 0)).toEqual({ top: 104, height: 636 });
    expect(gdScrubStrip('desktop', 976, 0)).toEqual({ top: 108, height: 852 });
    expect(gdScrubStrip('phone', 832, 34).height).toBe(602);
  });
});

describe('scrubber maths against doc 9.19', () => {
  // A 300-client list: 300 x 68 + 16 tall in a 832 high scroller, a 636 high strip.
  const range = { scrollHeight: 20416, clientHeight: 832, stripHeight: 636 };
  const max = range.scrollHeight - range.clientHeight;
  it('the track is the strip height minus 52', () => {
    has("The track is the strip's height minus 52");
    expect(gdScrubTrack(636)).toBe(584);
  });
  it('enabled only for a list longer than 2.5 viewports', () => {
    expect(gdScrubEnabled(12, 68, 832)).toBe(false);
    expect(gdScrubEnabled(30, 68, 832)).toBe(false); // 2040 < 2080
    expect(gdScrubEnabled(31, 68, 832)).toBe(true);
    expect(gdScrubEnabled(0, 68, 832)).toBe(false);
  });
  it('the thumb sits at scrollTop / (scrollHeight - clientHeight) x track', () => {
    has('`scrollTop / (scrollHeight - clientHeight) × track`');
    expect(gdScrubThumbY(0, range)).toBe(0);
    expect(gdScrubThumbY(max, range)).toBe(584);
    expect(gdScrubThumbY(max / 2, range)).toBe(292);
  });
  it('a list that fits has no range: the thumb stays at the top', () => {
    expect(gdScrubThumbY(0, { scrollHeight: 500, clientHeight: 832, stripHeight: 636 })).toBe(0);
  });
  it('dragging the thumb moves the list by dy / track of the range', () => {
    has('`scrollTop = start + dy / (strip height - 52) × (scrollHeight - clientHeight)`');
    expect(gdScrubDragTop(5000, 58.4, range)).toBeCloseTo(5000 + 0.1 * max, 6);
    expect(gdScrubDragTop(5000, -58.4, range)).toBeCloseTo(5000 - 0.1 * max, 6);
  });
  it('a drag never leaves the list: it stops at the top and the bottom', () => {
    expect(gdScrubDragTop(100, -9999, range)).toBe(0);
    expect(gdScrubDragTop(100, 9999, range)).toBe(max);
  });
  it('pressing the strip jumps to (y - 26) / track of the range', () => {
    has('`scrollTop = (y - strip top - 26) / (strip height - 52) × (scrollHeight - clientHeight)`');
    expect(gdScrubJumpTop(26, range)).toBe(0);
    expect(gdScrubJumpTop(26 + 292, range)).toBeCloseTo(max / 2, 6);
    expect(gdScrubJumpTop(0, range)).toBe(0);
    expect(gdScrubJumpTop(636, range)).toBe(max);
  });
  it('a press is on the thumb when it lands within its 44 px, which start at the strip top plus its travel (the prototype: `.scrub i{top:0}`)', () => {
    expect([
      gdScrubOnThumb(-1, 0),
      gdScrubOnThumb(0, 0),
      gdScrubOnThumb(44, 0),
      gdScrubOnThumb(45, 0),
    ]).toEqual([false, true, true, false]);
    expect(gdScrubOnThumb(300, 292)).toBe(true);
    expect(gdScrubOnThumb(291, 292)).toBe(false);
  });
  it('the bubble names the row at floor((scrollTop - list top + 120) / row height)', () => {
    has('`floor((scrollTop - list top + 120) / row height)`');
    expect(gdScrubRow(0, 208, 68, 300)).toBe(0);
    expect(gdScrubRow(208 + 68 * 10, 208, 68, 300)).toBe(11);
    expect(gdScrubRow(99999, 208, 68, 300)).toBe(299);
    expect(() => gdScrubRow(0, 208, 68, 0)).toThrow();
  });
  it('the words: a status word in urgency order, the first letter in name order', () => {
    has('"Red flag", "Overdue", "Off track", "Due", "New", "On track"');
    expect(
      (['flag', 'overdue', 'off', 'due', 'new', 'ok'] as const).map((k) =>
        gdScrubWord({ order: 'urgency', kind: k, name: 'x' }),
      ),
    ).toEqual(['Red flag', 'Overdue', 'Off track', 'Due', 'New', 'On track']);
    expect(gdScrubWord({ order: 'name', kind: 'ok', name: 'anna Lee' })).toBe('A');
  });
});
