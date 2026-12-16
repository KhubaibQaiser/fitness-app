import { describe, expect, it } from 'vitest';
import { TOAST_MS, TOAST_WITH_ACTION_MS } from '../motion/dismiss-timer';
import {
  TOAST_VISIBLE,
  toastBottomOffset,
  toastDuration,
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
});
