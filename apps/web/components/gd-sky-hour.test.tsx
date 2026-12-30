// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GlassDeckSky } from '../../../packages/ui/src/glass-deck/sky/sky';
import { resetSkyHour } from '../../../packages/ui/src/glass-deck/sky/sky-hour-store';
import { useSkyHour } from '../../../packages/ui/src/glass-deck/sky/use-sky-hour';

const Probe = () => <span>{useSkyHour()}</span>;

describe('useSkyHour on the web', () => {
  let host: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  const readPoolStyles = () =>
    Array.from(host.querySelectorAll<HTMLElement>('[data-pool]'), (pool) => ({
      name: pool.dataset.pool,
      x: pool.style.getPropertyValue('--gd-pool-x'),
      y: pool.style.getPropertyValue('--gd-pool-y'),
      light: pool.style.getPropertyValue('--gd-pool-c-light'),
      dark: pool.style.getPropertyValue('--gd-pool-c-dark'),
    }));

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.useFakeTimers({ toFake: ['Date'] });
    resetSkyHour();
    host = document.body.appendChild(document.createElement('div'));
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    vi.restoreAllMocks();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  /** PR 8 pass 11 (ruling O237): on the web the sky holds until the tab becomes visible again. */
  it('holds the sky pools with no event and while hidden, then updates them when visible', () => {
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    const setVisibility = (state: 'visible' | 'hidden') => {
      visibility.mockReturnValue(state);
      act(() => {
        document.dispatchEvent(new Event('visibilitychange'));
      });
    };

    vi.setSystemTime(new Date(2026, 11, 7, 9, 0));
    act(() =>
      root.render(
        <>
          <Probe />
          <GlassDeckSky />
        </>,
      ),
    );
    expect(host.querySelector('span')?.textContent).toBe('9');
    const morning = readPoolStyles();
    expect(morning).toMatchInlineSnapshot(`
      [
        {
          "dark": "rgb(255,184,115)",
          "light": "rgb(255,209,164)",
          "name": "sun",
          "x": "calc(17.176470588235293% + 31.51058823529412px)",
          "y": "calc(30.16608996539792% + 19.040553633217996px)",
        },
        {
          "dark": "rgb(56,184,183)",
          "light": "rgb(126,209,208)",
          "name": "cool",
          "x": "calc(82.82352941176471% + -31.510588235294122px)",
          "y": "calc(92% + -40.32000000000001px)",
        },
      ]
    `);

    vi.setSystemTime(new Date(2026, 11, 7, 18, 0));
    expect(host.querySelector('span')?.textContent).toBe('9');
    expect(readPoolStyles()).toEqual(morning);
    setVisibility('hidden');
    expect(host.querySelector('span')?.textContent).toBe('9');
    expect(readPoolStyles()).toEqual(morning);

    setVisibility('visible');
    expect(host.querySelector('span')?.textContent).toBe('18');
    expect(readPoolStyles()).toMatchInlineSnapshot(`
      [
        {
          "dark": "rgb(255,139,78)",
          "light": "rgb(255,180,140)",
          "name": "sun",
          "x": "calc(82.82352941176471% + -31.510588235294122px)",
          "y": "calc(30.166089965397923% + 19.040553633217993px)",
        },
        {
          "dark": "rgb(36,137,157)",
          "light": "rgb(113,178,191)",
          "name": "cool",
          "x": "calc(17.176470588235293% + 31.51058823529412px)",
          "y": "calc(92% + -40.32000000000001px)",
        },
      ]
    `);
  });
});
