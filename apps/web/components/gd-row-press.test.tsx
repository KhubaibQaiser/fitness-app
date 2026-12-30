// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { stubFinishedWebAnimations } from './web-test-animations';

vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));

it('preserves immediate responder presses, delayed touch presses, and arrival fades', async () => {
  const media = Object.assign(new EventTarget(), {
    matches: false,
    media: '(prefers-reduced-motion: reduce)',
    addListener: () => undefined,
    removeListener: () => undefined,
  });
  vi.stubGlobal('matchMedia', () => media);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const restoreAnimations = stubFinishedWebAnimations();
  const animate = vi.spyOn(Element.prototype, 'animate');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  let mounted = true;

  try {
    const { Pressable } = await import('react-native');
    const { useGdRow } = await import('@gymos/ui');
    const Row = ({ touch = false, arrive = false }: { touch?: boolean; arrive?: boolean }) => {
      const { ref, pressableProps, style } = useGdRow('desktop', false, arrive);
      return (
        <Pressable
          accessibilityRole="button"
          {...pressableProps}
          onPressIn={(event) => {
            // The installed RNW responder reports no pointerType. Also exercise events that do carry it.
            const nativeEvent = touch
              ? { ...event.nativeEvent, pointerType: 'touch' }
              : event.nativeEvent;
            pressableProps.onPressIn({ ...event, nativeEvent });
          }}
        >
          <span ref={ref} style={style}>
            Row
          </span>
        </Pressable>
      );
    };
    const draw = (touch: boolean, arrive = false) =>
      act(() => root.render(<Row touch={touch} arrive={arrive} />));
    const mouse = (type: 'mousedown' | 'mouseup') => {
      const button = host.querySelector('[role="button"]');
      if (button === null) throw new Error('Missing pressed row');
      act(() => {
        button.dispatchEvent(new MouseEvent(type, { bubbles: true, button: 0 }));
      });
    };
    const scale = () => host.querySelector('span')?.style.transform;
    const advance = (ms: number) => {
      act(() => {
        vi.advanceTimersByTime(ms);
      });
    };
    const press = () => {
      mouse('mousedown');
      advance(50); // RNW's responder delay, before our row receives onPressIn.
    };

    vi.useFakeTimers();
    draw(false);
    press();
    expect(scale()).toBe('scale(0.98)');
    mouse('mouseup');
    expect(scale()).toBe('none');

    draw(true, true);
    expect(animate).toHaveBeenLastCalledWith(
      [{ opacity: 0.3 }, { opacity: 1 }],
      expect.objectContaining({ duration: 240, fill: 'backwards' }),
    );
    press();
    advance(69);
    expect(scale()).toBe('none');
    draw(true, true);
    advance(1);
    expect(scale()).toBe('scale(0.98)');
    expect(animate).toHaveBeenCalledTimes(1);
    mouse('mouseup');

    press();
    mouse('mouseup');
    advance(70);
    expect(scale()).toBe('none');

    act(() => {
      media.dispatchEvent(Object.assign(new Event('change'), { matches: true }));
    });
    expect(animate).toHaveBeenLastCalledWith(
      [{ opacity: 0.3 }, { opacity: 1 }],
      expect.objectContaining({ duration: 120, easing: 'linear' }),
    );
    press();
    advance(70);
    expect(scale()).toBe('none');
    expect(host.querySelector('span')?.style.opacity).toBe('0.8');
    mouse('mouseup');

    const schedule = vi.spyOn(globalThis, 'setTimeout');
    const cancel = vi.spyOn(globalThis, 'clearTimeout');
    press();
    const index = schedule.mock.calls.findIndex(([, delay]) => delay === 70);
    expect(index).toBeGreaterThanOrEqual(0);
    const timer: unknown = schedule.mock.results[index]?.value;
    act(() => root.unmount());
    mounted = false;
    expect(cancel).toHaveBeenCalledWith(timer);
  } finally {
    if (mounted) act(() => root.unmount());
    host.remove();
    vi.restoreAllMocks();
    vi.useRealTimers();
    restoreAnimations();
    vi.unstubAllGlobals();
  }
});
