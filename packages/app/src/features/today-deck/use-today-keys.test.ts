// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { useTodayKeys, type TodayKeys } from './use-today-keys';

const Harness = (keys: TodayKeys) => {
  useTodayKeys(keys);
  return null;
};

const press = (target: EventTarget, key: string, options?: KeyboardEventInit) => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options });
  target.dispatchEvent(event);
  return event.defaultPrevented;
};

it('keeps one live keyboard listener, hands fields and enter buttons their own keys, and cleans up', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const host = document.createElement('section');
  const field = document.createElement('input');
  const button = document.createElement('button');
  const label = document.createElement('span');
  button.append(label);
  host.append(field, button);
  document.body.append(host);
  const root = createRoot(document.createElement('section'));
  const action = vi.fn<() => void>();
  const later = vi.fn<() => void>();
  const skip = vi.fn<() => void>();
  const back = vi.fn<() => void>();
  const scroll = vi.fn<(by: number) => void>();
  const keys = { enabled: true, scroll: null, act: action, skip, back };
  const draw = (props: TodayKeys) => {
    act(() => root.render(createElement(Harness, props)));
  };
  try {
    draw(keys);
    expect(press(field, 'ArrowRight')).toBe(false);
    expect(press(label, 'Enter')).toBe(false);
    expect(press(window, 'ArrowRight', { ctrlKey: true })).toBe(false);
    expect(action).not.toHaveBeenCalled();
    expect(press(window, 'ArrowRight')).toBe(true);
    expect(action).toHaveBeenCalledOnce();
    expect(press(window, 'ArrowUp')).toBe(true);
    expect(press(window, 'ArrowDown')).toBe(true);
    expect(skip).toHaveBeenCalledOnce();
    expect(back).toHaveBeenCalledOnce();

    draw({ ...keys, act: later, scroll });
    expect(press(window, 'Enter')).toBe(true);
    expect(later).toHaveBeenCalledOnce();
    expect(action).toHaveBeenCalledOnce();
    expect(press(window, 'ArrowDown')).toBe(true);
    expect(scroll).toHaveBeenCalledExactlyOnceWith(40);
    expect(back).toHaveBeenCalledOnce();

    draw({ ...keys, enabled: false });
    expect(press(window, 'ArrowRight')).toBe(false);
    draw(keys);
  } finally {
    act(() => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }

  expect(press(window, 'ArrowRight')).toBe(false);
  expect(action).toHaveBeenCalledOnce();
});
