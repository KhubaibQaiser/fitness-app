import { describe, expect, it } from 'vitest';
import { resolveAnim } from '../gd-anim';
import { cssBezier, GD_BEZIER, GD_MS } from '../gd-motion';
import { GD_ICON_SWAP, GD_ICON_SWAP_POSE, gdIconSwapFrames } from './gd-icon-swap-spec';

describe('the icon swap', () => {
  it('the leaving icon turns 60 degrees further, shrinks to .6 and fades out', () => {
    expect(GD_ICON_SWAP_POSE.leaving).toEqual({
      from: { opacity: 1, rotate: 0, scale: 1 },
      to: { opacity: 0, rotate: 60, scale: 0.6 },
    });
  });
  it('the arriving icon comes from minus 60 degrees and .6, faded out, to rest', () => {
    expect(GD_ICON_SWAP_POSE.arriving).toEqual({
      from: { opacity: 0, rotate: -60, scale: 0.6 },
      to: { opacity: 1, rotate: 0, scale: 1 },
    });
  });
  it('takes the shared 240 ms and the shared `out` curve, no constant of its own', () => {
    expect(GD_ICON_SWAP.ms).toBe(GD_MS.move);
    expect(GD_ICON_SWAP.ms).toBe(240);
    expect(GD_ICON_SWAP.ease).toBe(cssBezier(GD_BEZIER.out));
  });
  it('writes each pose as keyframes, in the same order in both directions', () => {
    expect(gdIconSwapFrames('leaving')).toEqual([
      { opacity: 1, transform: 'rotate(0deg) scale(1)' },
      { opacity: 0, transform: 'rotate(60deg) scale(0.6)' },
    ]);
    expect(gdIconSwapFrames('arriving')).toEqual([
      { opacity: 0, transform: 'rotate(-60deg) scale(0.6)' },
      { opacity: 1, transform: 'rotate(0deg) scale(1)' },
    ]);
  });
  it.each(['leaving', 'arriving'] as const)(
    '%s: under reduced motion a plain crossfade at the shared reduced duration, no turn or scale',
    (role) => {
      const run = resolveAnim(
        gdIconSwapFrames(role),
        { dur: GD_ICON_SWAP.ms, ease: GD_ICON_SWAP.ease },
        { reduced: true },
      );
      expect(run?.duration).toBe(GD_MS.reduced);
      expect(run?.keyframes.map((f) => Object.keys(f))).toEqual([['opacity'], ['opacity']]);
    },
  );
  it('without reduced motion it runs 240 ms on the curve with the turn and the scale', () => {
    const run = resolveAnim(
      gdIconSwapFrames('leaving'),
      { dur: GD_ICON_SWAP.ms, ease: GD_ICON_SWAP.ease },
      { reduced: false },
    );
    expect(run?.duration).toBe(240);
    expect(run?.easing).toBe('cubic-bezier(0.16,1,0.3,1)');
    expect(run?.keyframes[1]).toHaveProperty('transform');
  });
});
