import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TurnstileOptions } from './turnstile';

const render = vi.fn<(host: unknown, options: TurnstileOptions) => string | undefined>();
const remove = vi.fn();
const onShown = vi.fn();
const frame = {};
const scripts: { src: string; onload?: () => void; onerror?: () => void; remove: () => void }[] =
  [];
const widget = () => {
  const options = render.mock.calls.at(-1)?.[1];
  if (options === undefined) throw new Error('no widget was drawn');
  return options;
};
const loaded = async () => {
  vi.stubGlobal('turnstile', { render, remove });
  scripts.at(-1)?.onload?.();
  await vi.advanceTimersByTimeAsync(0);
};

const load = async () => await import('./turnstile');
const start = async (width = 334, signal = new AbortController().signal) => {
  const { askTurnstile } = await load();
  const host = {
    getBoundingClientRect: () => ({ width }),
    contains: (node: unknown) => node === frame,
  } as HTMLElement;
  const token = askTurnstile({
    host,
    siteKey: 'site-key',
    action: 'signup',
    onShown,
    signal,
  });
  const settled = token.then(
    (value) => ({ value }),
    (error: unknown) => ({ error }),
  );
  return { host, settled };
};
const refused = async (settled: Promise<object>) => {
  const { HumanCheckError } = await import('./human-check-error');
  expect(await settled).toEqual({ error: expect.any(HumanCheckError) as Error });
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetModules();
  scripts.length = 0;
  render.mockReset().mockReturnValue('widget-1');
  remove.mockReset();
  onShown.mockReset();
  vi.stubGlobal('document', {
    documentElement: { dataset: { theme: 'dark' } },
    createElement: () => {
      const script = { src: '', remove: vi.fn() };
      scripts.push(script);
      return script;
    },
    head: { append: vi.fn() },
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('askTurnstile', () => {
  it('draws the widget as approved, gives its token and takes it away', async () => {
    const { host, settled } = await start();
    await loaded();
    expect(scripts[0]?.src).toBe(
      'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit',
    );
    expect(render).toHaveBeenCalledExactlyOnceWith(
      host,
      expect.objectContaining({
        sitekey: 'site-key',
        action: 'signup',
        appearance: 'interaction-only',
        size: 'flexible',
        theme: 'dark',
      }),
    );
    widget().callback('token-1');
    expect(await settled).toEqual({ value: 'token-1' });
    expect(remove).toHaveBeenCalledExactlyOnceWith('widget-1');
    expect(onShown).toHaveBeenLastCalledWith(null, false);
  });

  it('shows the box only once a person has to act, and then waits for them', async () => {
    const { settled } = await start(264);
    await loaded();
    expect(onShown).not.toHaveBeenCalled();
    expect(widget().size).toBe('compact');
    widget()['before-interactive-callback']();
    expect(onShown).toHaveBeenLastCalledWith('compact', false);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(remove).not.toHaveBeenCalled();
    widget()['after-interactive-callback']();
    widget().callback('token-2');
    expect(await settled).toEqual({ value: 'token-2' });
  });

  it('says when the box goes away with the keyboard focus in it', async () => {
    const { settled } = await start();
    await loaded();
    widget()['before-interactive-callback']();
    Object.assign(document, { activeElement: frame });
    remove.mockImplementation(() => Object.assign(document, { activeElement: null }));
    widget()['timeout-callback']();
    await refused(settled);
    expect(onShown).toHaveBeenLastCalledWith(null, true);
  });

  it.each(['error-callback', 'timeout-callback', 'unsupported-callback'] as const)(
    'fails and takes the widget away on %s',
    async (event) => {
      const { settled } = await start();
      await loaded();
      widget()[event]('300010');
      await refused(settled);
      expect(remove).toHaveBeenCalledOnce();
    },
  );

  it('fails when nothing answers in time, and draws nothing if the script comes later', async () => {
    const { settled } = await start();
    await vi.advanceTimersByTimeAsync(20_000);
    await refused(settled);
    await loaded();
    expect(render).not.toHaveBeenCalled();
  });

  it('fails when the script is blocked, and loads it again the next time', async () => {
    const first = await start();
    scripts[0]?.onerror?.();
    await refused(first.settled);
    const second = await start();
    expect(scripts).toHaveLength(2);
    await loaded();
    widget().callback('token-3');
    expect(await second.settled).toEqual({ value: 'token-3' });
    const third = await start();
    await vi.advanceTimersByTimeAsync(0);
    widget().callback('token-4');
    expect(await third.settled).toEqual({ value: 'token-4' });
    expect(scripts).toHaveLength(2);
  });

  it('loads the script again after one that never answered', async () => {
    const first = await start();
    await vi.advanceTimersByTimeAsync(20_000);
    await refused(first.settled);
    const second = await start();
    expect(scripts).toHaveLength(2);
    await loaded();
    widget().callback('token-5');
    expect(await second.settled).toEqual({ value: 'token-5' });
  });

  it('stops when the form is left', async () => {
    const left = new AbortController();
    const { settled } = await start(334, left.signal);
    await loaded();
    left.abort();
    await refused(settled);
    expect(remove).toHaveBeenCalledOnce();
  });
});
