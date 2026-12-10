import { describe, expect, it } from 'vitest';
import { designDoc } from './doc-tables';
import { GD_SEGMENTED } from './gd-controls-spec';
import {
  GD_SEARCH,
  gdChipSizing,
  gdPlateHeight,
  gdPlatePinned,
  gdPlateShadow,
} from './gd-search-spec';

const doc = designDoc();
const has = (text: string) => expect(doc).toContain(text);

describe('search plate against doc 9.17', () => {
  it('plate: padding 4, gap 4, radius 24, height 92 = 44 + 4 + 36 + 8', () => {
    has(
      '`display: grid`, gap 4, padding 4, radius 24. Height 92 (search 44 + gap 4 + chips 36 + padding 8',
    );
    has('`position: sticky; top: 0; z-index: 5`');
    expect(GD_SEARCH.plate).toMatchObject({ padding: 4, gap: 4, radius: 24, zIndex: 5 });
    expect(gdPlateHeight()).toBe(92);
  });
  it('pinned when scrollTop is greater than the title row height minus 1', () => {
    has("`scrollTop` is greater than the title row's height minus 1");
    expect(gdPlatePinned(51, 52)).toBe(false);
    expect(gdPlatePinned(52, 52)).toBe(true);
    expect(gdPlatePinned(0, 52)).toBe(false);
  });
  it('well: 44 high, radius 20, icon 20 at 14 from the left, input padding 0 46px 0 44px', () => {
    has('Height 44, radius 20, `background: well`');
    has('(`search`, 20 px, stroke 1.75) absolutely placed 14 from the left');
    has('padding `0 46px 0 44px`');
    has('a 2 px `focus` ring inside at −2 px');
    expect(GD_SEARCH.well).toMatchObject({
      height: 44,
      radius: 20,
      iconSize: 20,
      iconStroke: 1.75,
      iconStart: 14,
      padStart: 44,
      padEnd: 46,
      focusRing: 2,
      focusRingOffset: -2,
      fillMs: 240,
    });
  });
  it('clear: 44 target, 24 disc, 14 px icon at stroke 2.4, hidden at scale .6', () => {
    has('44 × 44, round, `ink-2`, holding a 24 px round disc');
    has('`x` icon of 14 px, stroke 2.4');
    has('opacity 0, `scale: .6`');
    has('Opacity over 240 ms; scale over 390 ms');
    expect(GD_SEARCH.clear).toEqual({
      target: 44,
      disc: 24,
      iconSize: 14,
      iconStroke: 2.4,
      hiddenScale: 0.6,
      fadeMs: 240,
      scaleMs: 390,
    });
  });
  it('key cap: 24 square, radius 7, 12 from the right, 10 from the top, fades over 140 ms, from 1024', () => {
    has(
      'a key cap "/" at the right, absolutely placed 12 from the right and 10 from the top, 24 × 24, radius 7',
    );
    has('it fades out over 140 ms while the field has focus or a value');
    expect(GD_SEARCH.keyCap).toEqual({
      size: 24,
      radius: 7,
      end: 12,
      top: 10,
      fadeMs: 140,
      minWidth: 1024,
    });
  });
  it('words: placeholder, the visually hidden label and the clear name', () => {
    has('Placeholder "Search by name"');
    has('Its label, "Search clients by name"');
    has('Named "Clear search"');
    expect(GD_SEARCH.placeholder).toBe('Search by name');
    expect(GD_SEARCH.label).toBe('Search clients by name');
    expect(GD_SEARCH.clearLabel).toBe('Clear search');
  });
  it('chips: the 9.17 table by width', () => {
    has('| Button height      | 36, with a transparent 4 px overhang above and below (44 touch)');
    has(
      '| Padding            | `0 6px`                                                                 | `0 4px`      | `0 6px` | `0 3px`      |',
    );
    has(
      '| Gap (label, count) | 6                                                                       | 4            | 6       | 4            |',
    );
    const sized = (w: number) => gdChipSizing(w);
    expect(sized(390)).toEqual({ padX: 6, gap: 6, size: 13 });
    expect(sized(1100)).toEqual({ padX: 4, gap: 4, size: 13 });
    expect(sized(1440)).toEqual({ padX: 6, gap: 6, size: 14 });
    expect(sized(359)).toEqual({ padX: 3, gap: 4, size: 12 });
    expect(sized(360)).toEqual({ padX: 6, gap: 6, size: 13 });
  });
  it('the chip variant of the segmented control: 36 high, radius 20 / 20, no padding, no glass', () => {
    has('Radius, thumb      | 20 / 20');
    const c = GD_SEGMENTED.chips;
    expect([c.buttonMinHeight, c.hitSlopY, c.trackRadius, c.thumbRadius, c.buttonRadius]).toEqual([
      36, 4, 20, 20, 20,
    ]);
    expect([c.padding, c.depth, c.grow]).toEqual([0, 'none', true]);
  });
});

describe("the pinned plate's shadow (9.17, 10.9)", () => {
  it('is the far `shadow`, not the near one, and fades over 240 ms; at rest there is none', () => {
    expect(gdPlateShadow('light', true, false)).toEqual({
      boxShadow: '0px 1px 1px 0px rgba(16,48,56,.05), 0px 14px 34px -12px rgba(16,48,56,.24)',
      transition: 'box-shadow 240ms ease',
    });
    expect(gdPlateShadow('dark', true, false).boxShadow).toBe(
      '0px 1px 1px 0px rgba(0,0,0,.22), 0px 14px 34px -10px rgba(0,0,0,.5)',
    );
    expect(gdPlateShadow('light', false, false).boxShadow).toBe('none');
  });
  it('cuts under reduced motion, which keeps no box-shadow transition (10.6)', () => {
    expect(gdPlateShadow('light', true, true).transition).toBe('none');
  });
});
