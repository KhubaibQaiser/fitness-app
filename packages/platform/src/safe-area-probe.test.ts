import { afterEach, describe, expect, it, vi } from 'vitest';
import { readSafeAreaInsets } from './safe-area-probe';

const fakeDocument = (padding: { paddingTop: string; paddingBottom: string }) => {
  const probe = { style: { cssText: '' }, remove: vi.fn() };
  vi.stubGlobal('getComputedStyle', () => padding);
  const doc = { createElement: () => probe, body: { append: vi.fn() } };
  return { doc: doc as unknown as Document, probe };
};

afterEach(() => vi.unstubAllGlobals());

describe('readSafeAreaInsets (ADR-0025)', () => {
  it('reads the top and bottom insets from env() and removes its probe', () => {
    const { doc, probe } = fakeDocument({ paddingTop: '47px', paddingBottom: '34px' });
    expect(readSafeAreaInsets(doc)).toEqual({ top: 47, right: 0, bottom: 34, left: 0 });
    expect(probe.style.cssText).toContain('padding-top:env(safe-area-inset-top,0px)');
    expect(probe.style.cssText).toContain('padding-bottom:env(safe-area-inset-bottom,0px)');
    expect(probe.remove).toHaveBeenCalledOnce();
  });

  it('reads no padding at all (an engine without layout) as no safe area', () => {
    const { doc } = fakeDocument({ paddingTop: '', paddingBottom: '' });
    expect(readSafeAreaInsets(doc)).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
  });

  it('fails loudly on an unreadable padding instead of guessing zero, and still removes its probe', () => {
    const { doc, probe } = fakeDocument({ paddingTop: 'auto', paddingBottom: '0px' });
    expect(() => readSafeAreaInsets(doc)).toThrow(/unreadable top padding/);
    expect(probe.remove).toHaveBeenCalledOnce();
  });
});
