// @vitest-environment jsdom
import { act, createElement, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { useGdCodePattern } from './use-gd-code-pattern';

const Probe = () => {
  const ref = useRef<HTMLInputElement>(null);
  useGdCodePattern(ref);
  return createElement('input', { ref });
};

describe('the code input on the web (doc 9.13)', () => {
  it('writes the numeric pattern to the mounted input', () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const host = document.createElement('div');
    const root = createRoot(host);
    try {
      act(() => root.render(createElement(Probe)));
      expect(host.querySelector('input')?.getAttribute('pattern')).toBe('[0-9]*');
    } finally {
      act(() => root.unmount());
      vi.unstubAllGlobals();
    }
  });
});
