import { describe, expect, it, vi } from 'vitest';
import { authDocRow, authDocRows } from './auth-doc.test-util';
import {
  AUTH,
  authFitTop,
  authLoadPhase,
  authRideEasing,
  authSkeletonFades,
  authThemeInset,
  authTop,
  authType,
} from './auth-spec';

// The ui package's entry loads React Native, which this node test setup cannot parse; the face is the web one's shape.
vi.mock('@gymos/ui', () => ({
  gdFontFace: (face: string, weight: number) => ({ fontFamily: face, fontWeight: String(weight) }),
}));

describe('the phone fit rule (doc section 4)', () => {
  const rows = authDocRows('## 4. Fit rules', '**On a change of content too');
  it('is clamp(16px, 14dvh, 140px): the doc’s 118.16 at 844 and 92.96 at 664', () => {
    expect(authTop(844)).toBeCloseTo(118.16);
    expect(authTop(664)).toBeCloseTo(92.96);
    expect(authTop(100)).toBe(16);
    expect(authTop(2000)).toBe(140);
  });
  // Column = top + brand 56 + 20 + panel + 24 bottom (3.1: wordmark 28, 4, sentence 24).
  const column = (top: number, panel: number) => top + 56 + 20 + panel + 24;
  it.each([
    ['390x844', 'four field errors', 844, 600],
    ['390x664', 'four field errors', 664, 600],
    ['390x664', 'duplicate phone', 664, 528],
  ] as const)('%s, sign-up %s: the doc’s measured top padding', (size, state, height, panel) => {
    const top = authTop(height);
    const fitted = authFitTop({ top, column: column(top, panel), window: height });
    expect(fitted).toBeCloseTo(Number(authDocRow(rows, size, state)[2]), 1);
  });
  it('the floor is the doc’s 24 again, with nothing above the brand: 390x664 sign-up with four errors', () => {
    const top = authTop(664);
    const fitted = authFitTop({ top, column: column(top, 600), window: 664 });
    expect(fitted).toBe(24);
    // Panel y = 24 + wordmark 28 + 4 + sentence 24 + 20; the column then runs 60 px past the window.
    expect(fitted + 56 + AUTH.phone.panelTop).toBe(100);
    expect(column(fitted, 600) - 664).toBe(60);
  });
  it('never goes under 24 px', () => {
    expect(authFitTop({ top: 93, column: 2000, window: 664 })).toBe(AUTH.fitFloor);
  });
});

describe('loading (doc 7.1, O200)', () => {
  it('shows no skeleton when the screen is ready within 150 ms', () => {
    expect(authLoadPhase({ ready: false, elapsedMs: 149, shownAtMs: null })).toBe('hold');
    expect(authLoadPhase({ ready: true, elapsedMs: 149, shownAtMs: null })).toBe('form');
  });
  it('shows it after 150 ms, then for at least 400 ms', () => {
    expect(authLoadPhase({ ready: false, elapsedMs: 150, shownAtMs: null })).toBe('skeleton');
    expect(authLoadPhase({ ready: true, elapsedMs: 549, shownAtMs: 150 })).toBe('skeleton');
    expect(authLoadPhase({ ready: true, elapsedMs: 550, shownAtMs: 150 })).toBe('form');
    expect(authLoadPhase({ ready: false, elapsedMs: 5000, shownAtMs: 150 })).toBe('skeleton');
  });
  it('fades a shown skeleton out over the form, but under reduced motion the form simply replaces it (7.10)', () => {
    expect(authSkeletonFades(true, false)).toBe(true);
    // Before, a reduced-motion skeleton still faded out and stayed mounted 240 ms, at opacity 0 over the form.
    expect(authSkeletonFades(true, true)).toBe(false);
    expect(authSkeletonFades(false, false)).toBe(false);
    expect(authSkeletonFades(false, true)).toBe(false);
  });
});

describe('type and numbers (doc 3.1, 3.3, 3.4, 5.1)', () => {
  it('draws the wordmark and the sentence at the doc sizes per width', () => {
    expect(authType('phone').wordmark).toMatchObject({
      fontSize: 24,
      lineHeight: 28,
      fontWeight: '650',
    });
    expect(authType('phone').sentence).toMatchObject({
      fontSize: 16,
      lineHeight: 24,
      fontWeight: '400',
    });
    expect(authType('desktop').wordmark).toMatchObject({ fontSize: 20, lineHeight: 24 });
    expect(authType('desktop').sentence).toMatchObject({
      fontSize: 40,
      lineHeight: 44,
      letterSpacing: -1,
    });
    expect(authType('compact').sentence).toMatchObject({ fontSize: 32, lineHeight: 36 });
  });
  it('keeps the pair of 3.3 (868 wide) and 3.4 (760 wide)', () => {
    expect(AUTH.desktop.brand + AUTH.desktop.gap + AUTH.desktop.panel).toBe(868);
    expect(AUTH.compact.brand + AUTH.compact.gap + AUTH.compact.panel).toBe(760);
  });
});

describe('the theme toggle (O252 replaces O243 and O201\u2019s segmented switch, at the owner\u2019s request of 2026-12-07)', () => {
  it('is a round 44 px button, never a smaller touch target', () => {
    expect(AUTH.theme.seat).toBe(44);
  });
  it('is out of the brand: the switch’s fixed places, its height and the fit floor’s share of it are gone', () => {
    for (const key of ['themeDesktop', 'themePhoneTop', 'themeSwitchHeight'])
      expect(Object.keys(AUTH)).not.toContain(key);
    expect(AUTH.fitFloor).toBe(24);
  });
  it.each([
    ['phone', 16],
    ['compact', 32],
    ['desktop', 32],
  ] as const)('%s: %s px from the window\u2019s top and right edges', (breakpoint, inset) => {
    expect(authThemeInset(breakpoint)).toBe(inset);
  });
  it('takes the layout\u2019s own gutters: the phone\u2019s 16, the desktop pair\u2019s 32', () => {
    expect(authThemeInset('phone')).toBe(AUTH.phone.gutter);
    expect(authThemeInset('compact')).toBe(AUTH.compact.padding);
    expect(authThemeInset('desktop')).toBe(AUTH.desktop.padding);
  });
});

describe('the brand\u2019s ride', () => {
  it('the ride never passes its end: the spring\u2019s overshoot is cut off', () => {
    expect(authRideEasing([0, 0.5, 0.98, 1.004, 1.001, 1], true, 'fallback')).toBe(
      'linear(0,0.5,0.98,1,1,1)',
    );
  });
  it('where linear() is not supported the shared stand-in curve is used', () => {
    expect(authRideEasing([0, 1.004, 1], false, 'cubic-bezier(.3,1.3,.55,1)')).toBe(
      'cubic-bezier(.3,1.3,.55,1)',
    );
  });
});
