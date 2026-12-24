import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { onGdPanelSettled } from './gd-panel-settled';

const frames: (() => void)[] = [];
const frame = () => frames.shift()?.();
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  frames.length = 0;
  vi.stubGlobal('requestAnimationFrame', (run: () => void) => frames.push(run));
  vi.stubGlobal('cancelAnimationFrame', () => {
    frames.length = 0;
  });
});
afterEach(() => vi.unstubAllGlobals());

const panelWith = (running: { finished: Promise<unknown> }[]) =>
  ({ getAnimations: () => running }) as unknown as HTMLElement;

describe('after the panel has settled (9.10)', () => {
  it('acts on the second frame when nothing resizes', () => {
    const act = vi.fn();
    onGdPanelSettled(panelWith([]), act);
    frame();
    expect(act).not.toHaveBeenCalled();
    frame();
    expect(act).toHaveBeenCalledTimes(1);
  });

  it('waits for the resize, and for the one that replaced it', async () => {
    const act = vi.fn();
    let finish: () => void = () => undefined;
    const second = { finished: new Promise<void>((resolve) => (finish = resolve)) };
    const running: { finished: Promise<unknown> }[] = [
      { finished: Promise.reject(new DOMException('replaced', 'AbortError')) },
    ];
    onGdPanelSettled(panelWith(running), act);
    frame();
    frame();
    running[0] = second;
    await flush();
    expect(act).not.toHaveBeenCalled();
    running.length = 0;
    finish();
    await flush();
    expect(act).toHaveBeenCalledTimes(1);
  });

  it('does nothing once cancelled, before the frame or during the resize', async () => {
    const act = vi.fn();
    onGdPanelSettled(panelWith([]), act)();
    frame();
    let finish: () => void = () => undefined;
    const running = [{ finished: new Promise<void>((resolve) => (finish = resolve)) }];
    const cancel = onGdPanelSettled(panelWith(running), act);
    frame();
    frame();
    cancel();
    running.length = 0;
    finish();
    await flush();
    expect(act).not.toHaveBeenCalled();
  });
});
