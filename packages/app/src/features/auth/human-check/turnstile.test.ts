// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TurnstileOptions } from './turnstile';

const render = vi.fn<(host: unknown, options: TurnstileOptions) => string | undefined>();
const remove = vi.fn();
const onShown = vi.fn();
const scripts: HTMLScriptElement[] = [];
const widget = () => {
  const options = render.mock.calls.at(-1)?.[1];
  if (options === undefined) throw new Error('no widget was drawn');
  return options;
};
const loaded = async () => {
  vi.stubGlobal('turnstile', { render, remove });
  scripts.at(-1)?.dispatchEvent(new Event('load'));
  await vi.advanceTimersByTimeAsync(0);
};

const load = async () => await import('./turnstile');
const start = async (width = 334, signal = new AbortController().signal) => {
  const { askTurnstile } = await load();
  const host = document.createElement('div');
  vi.spyOn(host, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, width, 0));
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
  const result = await settled;
  if (!('error' in result)) throw new Error('expected the challenge to fail');
  expect(result.error).toBeInstanceOf(HumanCheckError);
  expect(result).toEqual({ error: result.error });
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetModules();
  scripts.length = 0;
  render.mockReset().mockReturnValue('widget-1');
  remove.mockReset();
  onShown.mockReset();
  document.documentElement.dataset.theme = 'dark';
  vi.spyOn(document.head, 'append').mockImplementation((...nodes) => {
    for (const node of nodes) {
      if (node instanceof HTMLScriptElement) scripts.push(node);
    }
  });
});
afterEach(() => {
  document.body.replaceChildren();
  delete document.documentElement.dataset.theme;
  vi.restoreAllMocks();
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
    const { host, settled } = await start();
    await loaded();
    widget()['before-interactive-callback']();
    const frame = document.createElement('iframe');
    host.append(frame);
    document.body.append(host);
    frame.focus();
    remove.mockImplementation(() => frame.remove());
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
    scripts[0]?.dispatchEvent(new Event('error'));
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
