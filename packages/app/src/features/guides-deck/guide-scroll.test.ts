import { describe, expect, it } from 'vitest';
import { guideCurrent, guideJumpTop, guideLayoutTop } from './guide-scroll';

const tops = (...list: number[]) => list.map((top, i) => ({ id: `s${i}`, top }));

describe('the section being read', () => {
  it('is the last one whose top is at or above the line', () => {
    expect(guideCurrent(tops(-300, 40, 41), 40, false)).toBe('s1');
  });
  it('is the first before any reaches the line', () => {
    expect(guideCurrent(tops(200, 500), 40, false)).toBe('s0');
  });
  it('is the last at the very end of the page', () => {
    expect(guideCurrent(tops(-300, 200, 500), 40, true)).toBe('s2');
  });
});

describe('where a jump lands', () => {
  it('is 16 under the scroller’s top on desktop', () => {
    expect(guideJumpTop({ sectionTop: 1084, scrollerTop: 24, paneHeight: null })).toBe(1044);
  });
  it('is 12 under the pane on a phone', () => {
    expect(guideJumpTop({ sectionTop: 1000, scrollerTop: 12, paneHeight: 72 })).toBe(904);
  });
  it('is the same with the pane open, since its fold closes while the page moves', () => {
    expect(guideJumpTop({ sectionTop: 1431, scrollerTop: 12, paneHeight: 503 })).toBe(904);
  });
  it('is never above the top of the page', () => {
    expect(guideJumpTop({ sectionTop: 10, scrollerTop: 0, paneHeight: null })).toBe(0);
  });
});

describe('where a section sits', () => {
  it('adds up its layout offsets, so an entrance still moving it does not count', () => {
    const page = { offsetTop: 24, offsetParent: null };
    const article = { offsetTop: 100, offsetParent: page };
    expect(guideLayoutTop({ offsetTop: 300, offsetParent: article })).toBe(424);
  });
});
