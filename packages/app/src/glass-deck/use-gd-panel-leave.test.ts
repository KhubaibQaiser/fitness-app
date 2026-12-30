// @vitest-environment jsdom
import { act, createElement, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { useGdPanelLeave } from './use-gd-panel-leave';

const Panel = ({ onLeave }: { onLeave: (key: string, copy: Node) => void }) => {
  const ref = useRef<HTMLDivElement>(null);
  useGdPanelLeave(ref, 'signin', onLeave);
  return createElement('div', { ref }, createElement('span', null, 'Old content'));
};

describe('the leaving content (doc 9.10)', () => {
  it('hands over a deep copy as the panel unmounts', () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const host = document.createElement('div');
    const root = createRoot(host);
    const onLeave = vi.fn<(key: string, copy: Node) => void>();
    try {
      act(() => root.render(createElement(Panel, { onLeave })));
      const panel = host.firstElementChild;
      expect(onLeave).not.toHaveBeenCalled();

      act(() => root.render(null));
      expect(onLeave).toHaveBeenCalledTimes(1);
      const [key, copy] = onLeave.mock.calls[0] ?? [];
      expect(key).toBe('signin');
      expect(copy).toBeInstanceOf(HTMLElement);
      expect(copy).not.toBe(panel);
      expect(copy?.childNodes[0]?.textContent).toBe('Old content');
    } finally {
      act(() => root.unmount());
      vi.unstubAllGlobals();
    }
  });
});
