// @vitest-environment jsdom
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetSkyHour } from '../../../packages/ui/src/glass-deck/sky-hour-store';
import { useSkyHour } from '../../../packages/ui/src/glass-deck/use-sky-hour';

/** PR 8 pass 11 (ruling O237): on the web the hour holds until the tab becomes visible again. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const setVisibility = (state: 'visible' | 'hidden') => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: state });
  flushSync(() => document.dispatchEvent(new Event('visibilitychange')));
};

const Probe = () => createElement('span', null, useSkyHour());

describe('useSkyHour on the web', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    resetSkyHour();
  });
  afterEach(() => vi.useRealTimers());

  it('holds with no event and moves when the tab becomes visible', () => {
    vi.setSystemTime(new Date(2026, 11, 7, 9, 0));
    const host = document.createElement('div');
    const root = createRoot(host);
    flushSync(() => root.render(createElement(Probe)));
    expect(host.textContent).toBe('9');
    vi.setSystemTime(new Date(2026, 11, 7, 18, 0));
    expect(host.textContent).toBe('9');
    setVisibility('hidden');
    expect(host.textContent).toBe('9');
    setVisibility('visible');
    expect(host.textContent).toBe('18');
    flushSync(() => root.unmount());
  });
});
