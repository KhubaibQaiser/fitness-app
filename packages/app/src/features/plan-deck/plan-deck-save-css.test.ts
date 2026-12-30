import { describe, expect, it, vi } from 'vitest';

vi.mock('@gymos/ui', () => ({
  GD_BEZIER: new Proxy({}, { get: () => [0, 0, 1, 1] }),
  cssBezier: () => 'linear',
  gdFontFace: () => ({ fontFamily: 'f' }),
  gdSpringCurve: () => ({ points: [0, 1] }),
}));

const { PLAN_LEAVE_MS, planDeckSaveCss } = await import('./plan-deck-save-css');

const css = planDeckSaveCss();
const wide = css.slice(css.indexOf('@media (min-width:1024px)'));

describe('the save bar’s look (design 18.2)', () => {
  it('floats over the meals: 12 from the bottom on a phone, 24 from 1024', () => {
    expect(css).toContain('.bar6{position:sticky;bottom:12px;z-index:7;margin-top:12px;');
    expect(wide).toContain('.bar6{bottom:24px;}');
  });
  it('a control reached with Tab scrolls clear of the bar', () => {
    const control = '.c-in:has(.bar6) :is(a,button):not(.bar6 *)';
    expect(css).toContain(`${control}{scroll-margin-bottom:calc(var(--bar-h) + 36px);}`);
    expect(wide).toContain(`${control}{scroll-margin-bottom:calc(var(--bar-h) + 72px);}`);
  });
  it('is a column with buttons of 48, from 1024 a row with buttons of 56 and a main one of 240', () => {
    expect(css).toContain('.b6{display:flex;flex-direction:column;gap:8px;padding:8px;');
    expect(css).toContain('.b6a .act{height:48px;border-radius:18px;font-size:15px;}');
    expect(wide).toContain('flex-direction:row;align-items:center;');
    expect(wide).toContain('.b6a .act{height:56px;}');
    expect(wide).toContain('.b6a .a-go{flex:0 0 240px;}');
  });
  it('wraps its buttons where the main one would not hold its words', () => {
    expect(css).toContain('.b6a{display:flex;flex-flow:row wrap;gap:8px;}');
    expect(css).toContain('.b6a .a-go{flex:1;}');
  });
  it('the line about a check with no answer has no padding of its own (18.9)', () => {
    expect(css).toContain('.well>.nf.nc6{padding:0;}');
  });
  it('rises in 492 ms and leaves in 180', () => {
    expect(css).toContain('animation:gdpl-bar-in 492ms var(--sp-bar) backwards;');
    expect(PLAN_LEAVE_MS).toBe(180);
    expect(css).toContain('animation:gdpl-bar-out 180ms linear forwards;');
  });
  it('stands still under reduced motion', () => {
    expect(css).toMatch(
      /@media \(prefers-reduced-motion:reduce\)\{\.gd-pl \.bar6,\.gd-pl \.bar6 \.dot5\{animation:none;\}\}/,
    );
  });
  it('what waits stands at 45% (18.9, 18.10)', () => {
    expect(css).toContain('.hold9>.meal{opacity:.45;}');
    expect(css).toMatch(
      /\.tot\[aria-busy=true\],[^}]*\.stp\.wait button\[aria-disabled=true\],[^}]*\{opacity:\.45;\}/,
    );
  });
});
