import { describe, expect, it } from 'vitest';
import { TOAST_MS, TOAST_WITH_ACTION_MS } from '../../motion/dismiss-timer';
import {
  TOAST_VISIBLE,
  toastBottomOffset,
  toastDragOpacity,
  toastDuration,
  toastFlyTo,
  toastMark,
  toastPlace,
  toastRightOffset,
  toastVariant,
} from './toast-layout';

describe('toast layout (ADR-0030)', () => {
  it('shows two toasts, and sits above the 84 px dock on a phone', () => {
    expect(TOAST_VISIBLE).toBe(2);
    expect(toastBottomOffset(false)).toBe(84 + 16);
    expect(toastRightOffset(false)).toBe(16);
  });

  it('sits 16 px from the corner on desktop', () => {
    expect(toastBottomOffset(true)).toBe(16);
    expect(toastRightOffset(true)).toBe(16);
  });

  it('treats a plain toast as info, and keeps warning, error and success', () => {
    expect(toastVariant(undefined)).toBe('info');
    expect(toastVariant('default')).toBe('info');
    expect(toastVariant('info')).toBe('info');
    expect(toastVariant('warning')).toBe('warning');
    expect(toastVariant('error')).toBe('error');
    expect(toastVariant('success')).toBe('success');
  });

  it('waits 4 s, or 6 s when the toast has an action', () => {
    expect(toastDuration(false)).toBe(TOAST_MS);
    expect(toastDuration(true)).toBe(TOAST_WITH_ACTION_MS);
  });

  it('shows the oldest two and keeps a third waiting', () => {
    expect([0, 1].map((index) => toastPlace(index, 2))).toEqual([0, 1]);
    expect([0, 1, 2, 3].map((index) => toastPlace(index, 4))).toEqual([null, null, 0, 1]);
    expect(toastPlace(0, 1)).toBe(0);
  });

  it('gives a warning and a failure a badge in the status colour, a save a check, a plain toast nothing', () => {
    expect(toastMark('info')).toBeNull();
    expect(toastMark('success')).toEqual({ kind: 'check' });
    expect(toastMark('warning')).toEqual({ kind: 'badge', icon: 'caution', status: 'over' });
    expect(toastMark('error')).toEqual({ kind: 'badge', icon: 'alert', status: 'flag' });
  });

  it('fades with the drag, down to a fifth', () => {
    expect(toastDragOpacity(0)).toBe(1);
    expect(toastDragOpacity(-130)).toBe(0.5);
    expect(toastDragOpacity(400)).toBe(0.2);
  });

  it('flies off past 72 px, the way it was dragged, and stays under it', () => {
    expect(toastFlyTo(72, 300)).toBeNull();
    expect(toastFlyTo(-72, 300)).toBeNull();
    expect(toastFlyTo(73, 300)).toBe(348);
    expect(toastFlyTo(-73, 300)).toBe(-348);
  });
});
