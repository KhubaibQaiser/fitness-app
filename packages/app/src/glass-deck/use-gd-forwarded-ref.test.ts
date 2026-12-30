// @vitest-environment jsdom
import { act, createElement, createRef, type Ref } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GdLeavingContext } from './gd-leaving-context';
import { useGdForwardedRef } from './use-gd-forwarded-ref';

let host: HTMLElement;
let root: Root;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  host = document.createElement('section');
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

const Input = ({ forwarded }: { forwarded: Ref<HTMLInputElement> }) => {
  const ref = useGdForwardedRef(forwarded, 'test input');
  return createElement('input', { ref });
};

describe('the forwarded ref inside a leaving copy (native exchange, doc 9.10)', () => {
  it('the live tree forwards the element and clears the previous ref when the screen changes it', () => {
    const before = createRef<HTMLInputElement>();
    const after = createRef<HTMLInputElement>();
    act(() => root.render(createElement(Input, { forwarded: before })));
    const input = host.querySelector('input');
    expect(input).not.toBeNull();
    expect(before.current).toBe(input);

    act(() => root.render(createElement(Input, { forwarded: after })));
    expect(before.current).toBeNull();
    expect(after.current).toBe(input);
  });

  it('a leaving copy neither overwrites nor clears the live input ref', () => {
    const screen = createRef<HTMLInputElement>();
    const Live = createElement(Input, { key: 'live', forwarded: screen });
    const Leaving = createElement(
      GdLeavingContext.Provider,
      { key: 'leaving', value: true },
      createElement(Input, { forwarded: screen }),
    );
    act(() => root.render([Live, Leaving]));
    const [live, leaving] = host.querySelectorAll('input');
    expect(leaving).toBeDefined();
    expect(screen.current).toBe(live);

    act(() => root.render([Live]));
    expect(screen.current).toBe(live);
  });
});
