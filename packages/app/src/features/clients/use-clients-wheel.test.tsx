// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useClientsWheel } from './use-clients-wheel';

let root: Root | undefined;

beforeEach(() => vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true));
afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

it('forwards vertical header wheel input to the current tray until disabled or unmounted', () => {
  const firstScroll = vi.fn();
  const nextScroll = vi.fn();
  const first = Object.assign(document.createElement('div'), { scrollBy: firstScroll });
  const next = Object.assign(document.createElement('div'), { scrollBy: nextScroll });
  let current = first;
  const scroller = { current: { getScrollableNode: () => current } };
  const head = document.body.appendChild(document.createElement('header'));
  const headRef = { current: head };
  const Harness = ({ enabled }: { enabled: boolean }) => {
    useClientsWheel(headRef, scroller, enabled);
    return null;
  };

  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const render = (enabled: boolean) => act(() => root?.render(<Harness enabled={enabled} />));
  render(true);
  const wheel = (options: WheelEventInit) => {
    const event = new WheelEvent('wheel', { cancelable: true, ...options });
    head.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  };

  wheel({ deltaY: 12 });
  wheel({ deltaY: -2, deltaMode: WheelEvent.DOM_DELTA_LINE });
  wheel({ deltaX: 20, deltaY: 2 });
  wheel({ deltaY: 30, ctrlKey: true });
  expect(firstScroll.mock.calls).toEqual([[{ top: 12 }], [{ top: -80 }]]);

  current = next;
  wheel({ deltaY: 9 });
  expect(nextScroll).toHaveBeenCalledExactlyOnceWith({ top: 9 });

  render(false);
  wheel({ deltaY: 10 });
  expect(nextScroll).toHaveBeenCalledTimes(1);

  render(true);
  wheel({ deltaY: 11 });
  expect(nextScroll).toHaveBeenCalledTimes(2);

  act(() => root?.unmount());
  root = undefined;
  wheel({ deltaY: 16 });
  expect(nextScroll).toHaveBeenCalledTimes(2);
});
