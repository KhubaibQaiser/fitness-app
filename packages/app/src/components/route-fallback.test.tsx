import { renderToString } from 'react-dom/server';
import { TamaguiProvider } from 'tamagui';
import { describe, expect, it, vi } from 'vitest';
import { config } from '@gymos/ui/tamagui-config';
import { ROUTE_FALLBACK_CSS, ROUTE_FALLBACK_DELAY_MS, RouteFallback } from './route-fallback';

vi.mock('react-native', () => vi.importActual('react-native-web'));

/**
 * ADR-0028 W6: the route's skeleton is in the static HTML from the first byte, invisible for 150 ms, then shown
 * (Today design 4.1, O200 as changed by ADR-0027). A CSS animation delay, not a timer: no script has to run.
 */
describe('RouteFallback (W6)', () => {
  it('waits 150 ms (O200)', () => {
    expect(ROUTE_FALLBACK_DELAY_MS).toBe(150);
  });

  it('starts hidden and shows after the delay, by CSS alone', () => {
    // Zero duration, `both` fill: hidden through the delay (backwards fill), visible after it (forwards fill).
    expect(ROUTE_FALLBACK_CSS).toContain(
      '@keyframes route-fallback-show{from{visibility:hidden}to{visibility:visible}}',
    );
    expect(ROUTE_FALLBACK_CSS).toContain('animation:route-fallback-show 0s linear 150ms both');
  });

  it('server-renders the skeleton inside the delayed wrapper, with its CSS, and no timer', () => {
    const setTimeoutSpy = vi.spyOn(globalThis, 'setTimeout');
    const html = renderToString(
      <TamaguiProvider config={config} defaultTheme="light">
        <RouteFallback>
          <p data-testid="today-block-card">skeleton</p>
        </RouteFallback>
      </TamaguiProvider>,
    );
    expect(html).toMatch(/class="[^"]*route-fallback[^"]*"[^>]*>.*today-block-card/s);
    expect(html).toContain('route-fallback-show');
    expect(setTimeoutSpy).not.toHaveBeenCalled();
    setTimeoutSpy.mockRestore();
  });
});
