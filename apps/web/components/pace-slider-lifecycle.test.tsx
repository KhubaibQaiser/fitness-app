// @vitest-environment jsdom
import { act, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';

vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
const { TamaguiProvider } = await import('tamagui');
const { config } = await import('@gymos/ui/tamagui-config');
const { PaceSlider } = await import('../../../packages/ui/src/components/pace-slider/pace-slider');

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const pointer = (target: EventTarget, type: string, clientX: number) =>
  target.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientX }));

it('keeps the drag listeners through updates, uses the current track settings and callbacks, and cleans up', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const add = vi.spyOn(window, 'addEventListener');
  const remove = vi.spyOn(window, 'removeEventListener');
  const pointerTypes = ['pointermove', 'pointerup', 'pointercancel'];
  const dragRegistrations = () => add.mock.calls.filter(([type]) => pointerTypes.includes(type));
  const dragRemovals = () => remove.mock.calls.filter(([type]) => pointerTypes.includes(type));
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const first = { onChange: vi.fn(), onHaptic: vi.fn() };
  const latest = { onChange: vi.fn(), onHaptic: vi.fn() };

  const render = (updated: boolean) =>
    act(() =>
      root.render(
        <StrictMode>
          <TamaguiProvider config={config} defaultTheme="light" disableInjectCSS>
            <PaceSlider
              min={updated ? 1000 : 800}
              max={updated ? 2600 : 2400}
              value={updated ? 2200 : 2000}
              valueText={updated ? '2,200 kcal' : '2,000 kcal'}
              ticks={[{ value: updated ? 2280 : 1920, label: 'Standard' }]}
              floor={updated ? 1700 : 1500}
              {...(updated ? latest : first)}
            />
          </TamaguiProvider>
        </StrictMode>,
      ),
    );

  const mountedListeners = () => {
    expect(dragRegistrations().map(([type]) => type)).toEqual([...pointerTypes, ...pointerTypes]);
    expect(dragRemovals()).toEqual(dragRegistrations().slice(0, pointerTypes.length));
    return dragRegistrations().slice(pointerTypes.length);
  };

  let activeListeners: ReturnType<typeof mountedListeners> = [];
  try {
    render(false);
    activeListeners = mountedListeners();
    const track = host.querySelector<HTMLElement>('[role="slider"]');
    if (!track) throw new Error('Missing pace slider');
    vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(new DOMRect(20, 0, 200, 44));

    act(() => {
      pointer(window, 'pointermove', 82);
      expect(pointer(track, 'pointerdown', 82)).toBe(false);
    });
    expect(first.onChange.mock.calls).toEqual([[1920]]);
    expect(first.onHaptic.mock.calls).toEqual([['select']]);

    add.mockClear();
    remove.mockClear();
    render(true);
    expect(dragRegistrations()).toEqual([]);
    expect(dragRemovals()).toEqual([]);

    act(() => {
      pointer(window, 'pointermove', 61);
      pointer(window, 'pointermove', 180);
      pointer(window, 'pointercancel', 180);
      pointer(window, 'pointermove', 61);
    });
    expect(latest.onChange.mock.calls).toEqual([[2280], [1700]]);
    expect(latest.onHaptic.mock.calls).toEqual([['select'], ['bound']]);
    expect(first.onChange.mock.calls).toEqual([[1920]]);
    expect(first.onHaptic.mock.calls).toEqual([['select']]);

    act(() => {
      pointer(track, 'pointerdown', 61);
      pointer(window, 'pointerup', 61);
      pointer(window, 'pointermove', 180);
    });
    expect(latest.onChange.mock.calls).toEqual([[2280], [1700], [2280]]);

    track.style.direction = 'rtl';
    act(() => {
      const key = new KeyboardEvent('keydown', {
        key: 'ArrowRight',
        shiftKey: true,
        bubbles: true,
        cancelable: true,
      });
      expect(track.dispatchEvent(key)).toBe(false);
      pointer(track, 'pointerdown', 179);
    });
    expect(latest.onChange.mock.calls).toEqual([[2280], [1700], [2280], [2300], [2280]]);
  } finally {
    act(() => root.unmount());
    host.remove();
  }

  expect(dragRemovals()).toEqual(activeListeners);
  pointer(window, 'pointermove', 180);
  expect(latest.onChange).toHaveBeenCalledTimes(5);
});
