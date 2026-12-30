import { afterEach, describe, expect, it, vi } from 'vitest';

const loadKeyPress = async (os: 'web' | 'ios' | 'android') => {
  vi.resetModules();
  vi.doMock('react-native', () => ({ Platform: { OS: os } }));
  return import('./key-press');
};

const { LINK_KEYS, pressKeys, radioKeys } = await loadKeyPress('web');

afterEach(() => {
  vi.doUnmock('react-native');
  vi.unstubAllGlobals();
});

const keyEvent = (key: string, currentTarget = new EventTarget(), target = currentTarget) => ({
  key,
  target,
  currentTarget,
  preventDefault: vi.fn(),
});

describe('pressKeys on web', () => {
  it.each(['Enter', ' '])('activates a button and prevents the default for %j', (key) => {
    const onPress = vi.fn();
    const event = keyEvent(key);

    pressKeys(onPress).onKeyDown?.(event);

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(event.preventDefault).toHaveBeenCalledTimes(1);
  });

  it('activates a link with Enter and leaves Space alone', () => {
    const onPress = vi.fn();
    const enter = keyEvent('Enter');
    const space = keyEvent(' ');
    const { onKeyDown } = pressKeys(onPress, LINK_KEYS);

    onKeyDown?.(space);
    expect(onPress).not.toHaveBeenCalled();
    expect(space.preventDefault).not.toHaveBeenCalled();

    onKeyDown?.(enter);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(enter.preventDefault).toHaveBeenCalledTimes(1);
  });

  it('leaves a key aimed at a nested control alone', () => {
    const onPress = vi.fn();
    const event = keyEvent('Enter', new EventTarget(), new EventTarget());
    const { onKeyDown } = pressKeys(onPress);

    expect(onKeyDown).toBeTypeOf('function');
    onKeyDown?.(event);

    expect(onPress).not.toHaveBeenCalled();
    expect(event.preventDefault).not.toHaveBeenCalled();
  });
});

describe('radioKeys on web', () => {
  it('makes only the checked radio tabbable, defaulting to the first', () => {
    const check = vi.fn();

    expect([0, 1, 2].map((index) => radioKeys(index, 1, 3, check).tabIndex)).toEqual([-1, 0, -1]);
    expect([0, 1, 2].map((index) => radioKeys(index, -1, 3, check).tabIndex)).toEqual([0, -1, -1]);
  });

  it.each(['Enter', ' '])('checks the focused radio and prevents the default for %j', (key) => {
    const check = vi.fn();
    const event = keyEvent(key);

    radioKeys(1, 0, 3, check).onKeyDown?.(event);

    expect(check).toHaveBeenCalledExactlyOnceWith(1);
    expect(event.preventDefault).toHaveBeenCalledTimes(1);
  });

  it.each([
    { direction: 'ltr', key: 'ArrowRight', index: 2, next: 0 },
    { direction: 'ltr', key: 'ArrowLeft', index: 0, next: 2 },
    { direction: 'rtl', key: 'ArrowRight', index: 0, next: 2 },
    { direction: 'rtl', key: 'ArrowLeft', index: 2, next: 0 },
    { direction: 'rtl', key: 'ArrowDown', index: 2, next: 0 },
    { direction: 'rtl', key: 'ArrowUp', index: 0, next: 2 },
  ])(
    'checks and focuses radio $next for $key from $index in $direction',
    ({ direction, key, index, next }) => {
      const radios = [{ focus: vi.fn() }, { focus: vi.fn() }, { focus: vi.fn() }];
      const querySelectorAll = vi.fn(() => radios);

      class RadioTarget extends EventTarget {
        readonly parentElement = { querySelectorAll };
      }

      vi.stubGlobal('HTMLElement', RadioTarget);
      vi.stubGlobal('getComputedStyle', () => ({ direction }));

      const check = vi.fn();
      const event = keyEvent(key, new RadioTarget());
      radioKeys(index, index, radios.length, check).onKeyDown?.(event);

      expect(check).toHaveBeenCalledExactlyOnceWith(next);
      expect(querySelectorAll).toHaveBeenCalledExactlyOnceWith(':scope > [role="radio"]');
      expect(radios.map((radio) => radio.focus.mock.calls.length)).toEqual(
        radios.map((_, radioIndex) => (radioIndex === next ? 1 : 0)),
      );
      expect(event.preventDefault).toHaveBeenCalledTimes(1);
    },
  );

  it('ignores other keys', () => {
    const check = vi.fn();
    const event = keyEvent('Tab');
    const { onKeyDown } = radioKeys(0, 0, 3, check);

    expect(onKeyDown).toBeTypeOf('function');
    onKeyDown?.(event);

    expect(check).not.toHaveBeenCalled();
    expect(event.preventDefault).not.toHaveBeenCalled();
  });
});

it.each(['ios', 'android'] satisfies ('ios' | 'android')[])(
  'returns no keyboard props on %s',
  async (os) => {
    const native = await loadKeyPress(os);

    expect(native.pressKeys(vi.fn())).toStrictEqual({});
    expect(native.radioKeys(0, 0, 3, vi.fn())).toStrictEqual({});
  },
);
