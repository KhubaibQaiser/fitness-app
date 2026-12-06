import { describe, expect, it } from 'vitest';
import { resolveAnim } from './gd-anim';

const slide = [
  { transform: 'none', opacity: 1 },
  { transform: 'translateY(80%)', opacity: 0 },
];

describe('resolveAnim', () => {
  it('defaults to 220 ms on the script OUT, fill backwards', () => {
    expect(resolveAnim(slide, {}, { reduced: false })).toMatchObject({
      duration: 220,
      easing: 'cubic-bezier(0.22,1,0.36,1)',
      delay: 0,
      fill: 'backwards',
    });
  });
  it('multiplies duration and delay by k', () => {
    const run = resolveAnim(slide, { dur: 200, delay: 10 }, { reduced: false, k: 5 });
    expect(run).toMatchObject({ duration: 1000, delay: 50 });
  });
  it('reduced: keeps only opacity, 120 ms linear, no delay', () => {
    const run = resolveAnim(slide, { dur: 200, delay: 10, ease: 'x' }, { reduced: true, k: 5 });
    expect(run).toEqual({
      keyframes: [{ opacity: 1 }, { opacity: 0 }],
      duration: 120,
      easing: 'linear',
      delay: 0,
      fill: 'backwards',
    });
  });
  it('reduced: an animation with no opacity is skipped', () => {
    expect(
      resolveAnim([{ transform: 'none' }, { transform: 'scale(2)' }], {}, { reduced: true }),
    ).toBeNull();
  });
});
