import { describe, expect, it, vi } from 'vitest';
import { resolveAnim } from '../../../../ui/src/glass-deck/gd-anim';
import { cssBezier, GD_BEZIER, GD_MS } from '../../../../ui/src/glass-deck/gd-motion';
import {
  AUTH_THEME_POSE,
  AUTH_THEME_SWAP,
  authThemeSwapFrames,
  authThemeToggleState,
} from './auth-theme-spec';

// The ui package's entry loads React Native, which this node test setup cannot parse; the motion constants are the same file.
vi.mock('@gymos/ui', async () => await import('../../../../ui/src/glass-deck/gd-motion'));

describe('the theme toggle shows the theme in use and says what a press does', () => {
  it('light: a sun, "Switch to dark theme", the next theme is dark', () => {
    expect(authThemeToggleState('light')).toEqual({
      icon: 'sun',
      name: 'Switch to dark theme',
      next: 'dark',
    });
  });
  it('dark: a moon, "Switch to light theme", the next theme is light', () => {
    expect(authThemeToggleState('dark')).toEqual({
      icon: 'moon',
      name: 'Switch to light theme',
      next: 'light',
    });
  });
});

describe('the icon change', () => {
  it('the leaving icon turns 60 degrees further, shrinks to .6 and fades out', () => {
    expect(AUTH_THEME_POSE.leaving).toEqual({
      from: { opacity: 1, rotate: 0, scale: 1 },
      to: { opacity: 0, rotate: 60, scale: 0.6 },
    });
  });
  it('the arriving icon comes from minus 60 degrees and .6, faded out, to rest', () => {
    expect(AUTH_THEME_POSE.arriving).toEqual({
      from: { opacity: 0, rotate: -60, scale: 0.6 },
      to: { opacity: 1, rotate: 0, scale: 1 },
    });
  });
  it('takes the shared 240 ms and the shared `out` curve, no constant of its own', () => {
    expect(AUTH_THEME_SWAP.ms).toBe(GD_MS.move);
    expect(AUTH_THEME_SWAP.ms).toBe(240);
    expect(AUTH_THEME_SWAP.ease).toBe(cssBezier(GD_BEZIER.out));
  });
  it('writes each pose as keyframes, in the same order in both directions', () => {
    expect(authThemeSwapFrames('leaving')).toEqual([
      { opacity: 1, transform: 'rotate(0deg) scale(1)' },
      { opacity: 0, transform: 'rotate(60deg) scale(0.6)' },
    ]);
    expect(authThemeSwapFrames('arriving')).toEqual([
      { opacity: 0, transform: 'rotate(-60deg) scale(0.6)' },
      { opacity: 1, transform: 'rotate(0deg) scale(1)' },
    ]);
  });
  it.each(['leaving', 'arriving'] as const)(
    '%s: under reduced motion a plain crossfade at the shared reduced duration, no turn or scale',
    (role) => {
      const run = resolveAnim(
        authThemeSwapFrames(role),
        { dur: AUTH_THEME_SWAP.ms, ease: AUTH_THEME_SWAP.ease },
        { reduced: true },
      );
      expect(run?.duration).toBe(GD_MS.reduced);
      expect(run?.keyframes.map((f) => Object.keys(f))).toEqual([['opacity'], ['opacity']]);
    },
  );
  it('without reduced motion it runs 240 ms on the curve with the turn and the scale', () => {
    const run = resolveAnim(
      authThemeSwapFrames('leaving'),
      { dur: AUTH_THEME_SWAP.ms, ease: AUTH_THEME_SWAP.ease },
      { reduced: false },
    );
    expect(run?.duration).toBe(240);
    expect(run?.easing).toBe('cubic-bezier(0.16,1,0.3,1)');
    expect(run?.keyframes[1]).toHaveProperty('transform');
  });
});
