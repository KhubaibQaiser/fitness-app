import { act, createElement, Fragment } from 'react';
import { createRoot, type Root } from 'test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDebouncedValue } from './use-debounced-value';

type ProbeProps = { value: string; delayMs?: number };

function DebounceProbe({ value, delayMs }: ProbeProps) {
  return createElement('output', { value: useDebouncedValue(value, delayMs) });
}

describe('useDebouncedValue', () => {
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    root = createRoot();
  });

  afterEach(() => {
    act(() => root.unmount());
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  function render(props: ProbeProps) {
    act(() => root.render(createElement(DebounceProbe, props)));
  }

  function advance(ms: number) {
    act(() => {
      vi.advanceTimersByTime(ms);
    });
  }

  function displayedValue(): unknown {
    return root.container.queryAll((node) => node.type === 'output')[0]?.props.value;
  }

  it('returns the initial value immediately', () => {
    render({ value: 'initial' });
    expect(displayedValue()).toBe('initial');
  });

  it('publishes only the latest value after the default delay', () => {
    render({ value: 'initial' });
    render({ value: 'older' });
    advance(150);
    render({ value: 'latest' });

    advance(299);
    expect(displayedValue()).toBe('initial');
    advance(1);
    expect(displayedValue()).toBe('latest');
  });

  it('restarts the pending wait when only the delay changes', () => {
    render({ value: 'initial', delayMs: 100 });
    render({ value: 'next', delayMs: 100 });
    advance(50);
    render({ value: 'next', delayMs: 200 });

    advance(199);
    expect(displayedValue()).toBe('initial');
    advance(1);
    expect(displayedValue()).toBe('next');
  });

  it('clears the pending timer on unmount', () => {
    render({ value: 'initial' });
    render({ value: 'next' });
    expect(vi.getTimerCount()).toBe(1);

    act(() => root.render(createElement(Fragment)));
    expect(vi.getTimerCount()).toBe(0);
  });
});
