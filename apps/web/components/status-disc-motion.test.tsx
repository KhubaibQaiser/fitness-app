// @vitest-environment jsdom
import { act, StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { stubFinishedWebAnimations } from './web-test-animations';

vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));

const motionQuery = '(prefers-reduced-motion: reduce)';
type MotionListener = (event: { matches: boolean }) => void;
const motionListeners = new Set<MotionListener>();
let reduced = false;
vi.stubGlobal('matchMedia', (media: string) => ({
  media,
  get matches() {
    return media === motionQuery && reduced;
  },
  addEventListener: (_type: string, listener: MotionListener) => {
    if (media === motionQuery) motionListeners.add(listener);
  },
  removeEventListener: (_type: string, listener: MotionListener) => {
    motionListeners.delete(listener);
  },
  addListener: (listener: MotionListener) => {
    if (media === motionQuery) motionListeners.add(listener);
  },
  removeListener: (listener: MotionListener) => {
    motionListeners.delete(listener);
  },
}));

const { GD_FAILED, GD_UNSURE, GdStatusDisc, TamaguiProvider, tamaguiConfig } =
  await import('@gymos/ui');

it('plays on mount and reads the latest motion preference only on remount', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const restoreAnimations = stubFinishedWebAnimations();
  const animate = vi.spyOn(Element.prototype, 'animate');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const draw = (node: ReactNode) => {
    act(() => {
      root.render(
        <StrictMode>
          <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
            {node}
          </TamaguiProvider>
        </StrictMode>,
      );
    });
  };

  const fullMotion = [
    { transform: 'scale(0.4)', opacity: 0 },
    { transform: 'none', opacity: 1 },
  ];
  const reducedMotion = [{ opacity: 0 }, { opacity: 1 }];
  try {
    draw(<GdStatusDisc mark={GD_FAILED} size={20} use="outOfDate" />);
    // StrictMode deliberately re-runs layout effects on mount in this development build.
    expect(animate).toHaveBeenCalledTimes(2);
    for (const [frames, options] of animate.mock.calls) {
      expect(frames).toEqual(fullMotion);
      expect(options).toMatchObject({ duration: 390, delay: 80, fill: 'backwards' });
    }
    const originalIcon = host.querySelector('svg')?.outerHTML;
    expect(originalIcon).toBeDefined();

    draw(<GdStatusDisc mark={GD_UNSURE} size={20} use="outOfDate" />);
    expect(host.querySelector('svg')?.outerHTML).not.toBe(originalIcon);
    expect(animate).toHaveBeenCalledTimes(2);

    expect(motionListeners.size).toBeGreaterThan(0);
    act(() => {
      reduced = true;
      for (const listen of motionListeners) listen({ matches: true });
    });
    expect(animate).toHaveBeenCalledTimes(2);

    draw(null);
    draw(<GdStatusDisc mark={GD_UNSURE} size={20} use="outOfDate" />);
    expect(animate).toHaveBeenCalledTimes(4);
    for (const [frames, options] of animate.mock.calls.slice(2)) {
      expect(frames).toEqual(reducedMotion);
      expect(options).toEqual({ duration: 120, delay: 0, easing: 'linear', fill: 'backwards' });
    }
  } finally {
    act(() => root.unmount());
    host.remove();
    animate.mockRestore();
    restoreAnimations();
    vi.unstubAllGlobals();
  }
});
