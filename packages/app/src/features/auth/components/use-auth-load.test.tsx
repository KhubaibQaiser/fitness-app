// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthLoad } from './use-auth-load';

const mocked = vi.hoisted(() => ({ fonts: vi.fn<() => Promise<unknown> | null>() }));
vi.mock('../auth-platform', () => ({ authFontsReady: mocked.fonts }));
vi.mock('@gymos/ui', () => ({ gdFontFace: () => ({}) }));

const Probe = ({ reduced }: { reduced: boolean }) => {
  const { phase, leaving } = useAuthLoad(reduced);
  return <output data-phase={phase ?? 'server'} data-leaving={leaving} />;
};

let host: HTMLDivElement;
let root: Root;
const show = (reduced = false) => act(() => root.render(<Probe reduced={reduced} />));
const advance = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });
const state = () => host.querySelector('output')?.dataset;
const delayFonts = () => {
  let finish: () => void = () => undefined;
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  mocked.fonts.mockReturnValue(pending);
  return () =>
    act(async () => {
      finish();
      await pending;
    });
};

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers();
  mocked.fonts.mockReset().mockReturnValue(null);
  host = document.createElement('div');
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('Auth font readiness and skeleton visibility', () => {
  it('shows the form immediately when its fonts are already available', () => {
    show();
    expect(state()).toMatchObject({ phase: 'form', leaving: 'false' });
    expect(vi.getTimerCount()).toBe(0);
  });

  it('waits 150 ms to show the skeleton, holds it for 400 ms and fades it for 240 ms', async () => {
    const finish = delayFonts();
    show();
    advance(149);
    expect(state()?.phase).toBe('hold');
    advance(1);
    expect(state()?.phase).toBe('skeleton');

    await finish();
    advance(399);
    expect(state()?.phase).toBe('skeleton');
    advance(1);
    expect(state()).toMatchObject({ phase: 'form', leaving: 'true' });
    advance(239);
    expect(state()?.leaving).toBe('true');
    advance(1);
    expect(state()?.leaving).toBe('false');
  });

  it('reads the current motion preference when font loading finishes', async () => {
    const finish = delayFonts();
    show();
    advance(150);
    show(true);
    await finish();
    advance(400);
    expect(state()).toMatchObject({ phase: 'form', leaving: 'false' });
    expect(vi.getTimerCount()).toBe(0);
  });

  it('clears the wait timer on unmount and ignores late font readiness', async () => {
    const finish = delayFonts();
    show();
    expect(vi.getTimerCount()).toBe(1);
    act(() => root.render(null));
    expect(vi.getTimerCount()).toBe(0);
    await finish();
    expect(state()).toBeUndefined();
    expect(vi.getTimerCount()).toBe(0);
  });
});
