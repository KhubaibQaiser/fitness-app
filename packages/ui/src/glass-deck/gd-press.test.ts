import { describe, expect, it } from 'vitest';
import { gdPressLook, gdPressTransition, gdPressWebStyle } from './gd-press';

describe('gdPressLook', () => {
  it('scales to .96 when pressed, rests at 1', () => {
    expect(gdPressLook(true, false)).toEqual({ scale: 0.96, opacity: 1 });
    expect(gdPressLook(false, false)).toEqual({ scale: 1, opacity: 1 });
  });
  it('reduced: dims to .8 and never scales', () => {
    expect(gdPressLook(true, true)).toEqual({ scale: 1, opacity: 0.8 });
    expect(gdPressLook(false, true)).toEqual({ scale: 1, opacity: 1 });
  });
});

describe('gdPressTransition', () => {
  const spring = 'linear(0,1)';
  it('in: 80 ms ease-out on both', () => {
    expect(gdPressTransition(true, false, spring)).toBe(
      'transform 80ms cubic-bezier(0,0,0.58,1), opacity 80ms cubic-bezier(0,0,0.58,1)',
    );
  });
  it('out: 420 ms on the control spring curve, opacity 240 ms ease', () => {
    expect(gdPressTransition(false, false, spring)).toBe(
      'transform 420ms linear(0,1), opacity 240ms cubic-bezier(0.25,0.1,0.25,1)',
    );
  });
  it('reduced: opacity only, 120 ms', () => {
    expect(gdPressTransition(true, true, spring)).toMatch(/^opacity 120ms /);
    expect(gdPressTransition(false, true, spring)).not.toContain('transform');
  });
  it('slow motion multiplies', () => {
    expect(gdPressTransition(true, false, spring, 5)).toContain('transform 400ms');
  });
});

describe('gdPressWebStyle', () => {
  it('sets no opacity at rest, so a disabled control keeps its own .4', () => {
    expect(gdPressWebStyle(false, false, 'linear(0,1)')).not.toHaveProperty('opacity');
    expect(gdPressWebStyle(false, true, 'linear(0,1)')).not.toHaveProperty('opacity');
    expect(gdPressWebStyle(true, false, 'linear(0,1)')).toMatchObject({ transform: 'scale(0.96)' });
  });
  it('reduced and pressed: dims to .8', () => {
    expect(gdPressWebStyle(true, true, 'linear(0,1)')).toMatchObject({
      opacity: 0.8,
      transform: 'none',
    });
  });
});
