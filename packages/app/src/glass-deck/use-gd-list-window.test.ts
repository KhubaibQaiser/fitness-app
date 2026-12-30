// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { useGdListWindow } from './use-gd-list-window';

vi.mock('@gymos/ui', () => ({
  gdRowHeight: () => 68,
  gdListWindow: (count: number, _layout: string, scroll: number, viewport: number) => ({
    start: Math.min(count, Math.max(0, Math.floor(scroll / 68) - 6)),
    end: Math.min(count, Math.ceil((scroll + viewport) / 68) + 6),
  }),
}));

const ListWindow = () => {
  const { start, end, moveTo } = useGdListWindow(300, 'phone', 832);
  return createElement(
    'button',
    { 'data-start': start, 'data-end': end, onClick: () => moveTo(9779) },
    'Jump',
  );
};

describe('useGdListWindow', () => {
  it('moves the window with a jump at once, without waiting for the scroll event', () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const host = document.createElement('div');
    const root = createRoot(host);
    try {
      act(() => root.render(createElement(ListWindow)));
      const jump = host.querySelector('button');
      if (jump === null) throw new Error('Expected the list window');
      expect(jump.dataset).toMatchObject({ start: '0', end: '19' });
      act(() => jump.click());
      // Row 143 is at 9779. The window holds it before any scroll event has been heard.
      expect(Number(jump.dataset.start)).toBeLessThanOrEqual(143);
      expect(Number(jump.dataset.end)).toBeGreaterThan(143 + 12);
    } finally {
      act(() => root.unmount());
      vi.unstubAllGlobals();
    }
  });
});
