import { beforeEach, describe, expect, it, vi } from 'vitest';
import { gdExchangeMoves } from '../../../../ui/src/glass-deck/gd-form-logic';
import { GD_FORM } from '../../../../ui/src/glass-deck/gd-form-spec';
import { commit, render, resetRuntime } from '../fake-react-test-runtime';
import type { useGdPanelExchange } from './use-gd-panel-exchange';

const rt = vi.hoisted(() => ({ animate: vi.fn(), reduced: false }));

vi.mock('react', async () => (await import('../fake-react-test-runtime')).fakeReact);
vi.mock('@gymos/ui', () => ({
  GD_FORM,
  gdAnimate: rt.animate,
  gdExchangeMoves,
  gdSpringCurve: () => ({ durationMs: 492 }),
  gdSpringEasing: () => 'spring',
  useReducedMotion: () => rt.reduced,
}));
const stripped: unknown[] = [];
vi.mock('./gd-panel-copy', () => ({ gdStripCopy: (node: unknown) => stripped.push(node) }));

class FakeElement {
  readonly fake = true;
}
class FakeHTMLElement extends FakeElement {
  inert = false;
  content: unknown[] = [];
  cancelled = 0;
  getAnimations() {
    return [{ cancel: () => this.cancelled++ }];
  }
  replaceChildren(...nodes: unknown[]) {
    this.content = nodes;
  }
}
vi.stubGlobal('Element', FakeElement);
vi.stubGlobal('HTMLElement', FakeHTMLElement);

type Hook = ReturnType<typeof useGdPanelExchange>;
let hook: Hook;
let layer: FakeHTMLElement;
let incoming: FakeElement;
let ready = true;

const frame = async (key: string, { strict = false } = {}) => {
  const { useGdPanelExchange: useIt } = await import('./use-gd-panel-exchange');
  hook = render(() => useIt(key, 1, ready));
  hook.arrive.current = incoming as never;
  hook.leave.current = layer as never;
  commit({ strict });
};

const deferred = () => {
  let done: () => void = () => undefined;
  let fail: (e: unknown) => void = () => undefined;
  const promise = new Promise<void>((resolve, reject) => {
    done = resolve;
    fail = reject;
  });
  return { promise, done, fail };
};

beforeEach(() => {
  resetRuntime();
  rt.animate.mockReset();
  rt.reduced = false;
  ready = true;
  stripped.length = 0;
  layer = new FakeHTMLElement();
  incoming = new FakeElement();
});

describe('the content exchange (doc 9.10)', () => {
  it('does not play on mount, also when Strict Mode runs the effect twice', async () => {
    await frame('signin', { strict: true });
    expect(rt.animate).not.toHaveBeenCalled();
  });

  it('plays once on a change of key, also under Strict Mode, with the doc timings', async () => {
    await frame('signin');
    await frame('forgot', { strict: true });
    const run = rt.animate.mock.calls.find((c) => c[0] === incoming);
    expect(run?.[2]).toMatchObject({ delay: 100, dur: 492 });
    expect(run?.[1]).toEqual([
      { opacity: 0, transform: 'translateX(16px)' },
      { opacity: 1, transform: 'none' },
    ]);
    expect(rt.animate.mock.calls.filter((c) => c[0] === incoming)).toHaveLength(1);
  });

  it('shows the old content as a stripped copy, inert, fading out over 100 ms', async () => {
    rt.animate.mockReturnValue(new Promise(() => undefined));
    await frame('signin');
    const old = new FakeElement();
    hook.onLeave('signin', old as never);
    expect(stripped).toEqual([old]);
    await frame('forgot');
    expect(layer.content).toEqual([old]);
    expect(layer.inert).toBe(true);
    const out = rt.animate.mock.calls.find((c) => c[0] === layer);
    expect(out?.[1]).toEqual([
      { opacity: 1, transform: 'none' },
      { opacity: 0, transform: 'translateX(-16px)' },
    ]);
    expect(out?.[2]).toMatchObject({ dur: 100, ease: 'linear' });
  });

  it('a late end of an older exit does not clear a newer one (A, B, C)', async () => {
    const first = deferred();
    const second = deferred();
    rt.animate.mockImplementation((el: unknown) =>
      el === layer
        ? rt.animate.mock.calls.length < 4
          ? first.promise
          : second.promise
        : Promise.resolve(),
    );
    await frame('a');
    hook.onLeave('a', new FakeElement() as never);
    await frame('b');
    const bCopy = new FakeElement();
    hook.onLeave('b', bCopy as never);
    await frame('c');
    expect(layer.content).toEqual([bCopy]);
    first.done();
    await first.promise;
    await Promise.resolve();
    expect(layer.content).toEqual([bCopy]);
    second.done();
    await second.promise;
    await Promise.resolve();
    expect(layer.content).toEqual([]);
  });

  it('clears the copy when the fade fails, and does not swallow the failure', async () => {
    const failing = deferred();
    rt.animate.mockImplementation((el: unknown) =>
      el === layer ? failing.promise : Promise.resolve(),
    );
    const unhandled: unknown[] = [];
    const collect = (reason: unknown) => unhandled.push(reason);
    process.on('unhandledRejection', collect);
    await frame('a');
    hook.onLeave('a', new FakeElement() as never);
    await frame('b');
    expect(layer.content).toHaveLength(1);
    const boom = new Error('boom');
    failing.fail(boom);
    await new Promise((r) => setTimeout(r, 0));
    process.off('unhandledRejection', collect);
    expect(layer.content).toEqual([]);
    expect(unhandled).toEqual([boom]);
  });

  it('before the screen is ready nothing plays, and the copy taken then is not shown by a later change', async () => {
    ready = false;
    await frame('signin');
    hook.onLeave('signin', new FakeElement() as never);
    await frame('forgot');
    expect(rt.animate).not.toHaveBeenCalled();
    expect(layer.content).toEqual([]);
    // The copy was taken: a later change with no new copy shows nothing from the old one.
    ready = true;
    await frame('reset');
    expect(layer.content).toEqual([]);
  });

  it('under reduced motion it is a cut: a 120 ms fade in, no leaving copy', async () => {
    rt.reduced = true;
    await frame('signin');
    hook.onLeave('signin', new FakeElement() as never);
    await frame('forgot');
    expect(layer.content).toEqual([]);
    expect(rt.animate.mock.calls.every((c) => c[0] !== layer)).toBe(true);
    expect(rt.animate.mock.calls[0]?.[3]).toEqual({ reduced: true });
  });
});
