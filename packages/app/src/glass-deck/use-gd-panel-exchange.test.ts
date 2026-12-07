import { beforeEach, describe, expect, it, vi } from 'vitest';
import { gdExchangeMoves } from '../../../ui/src/glass-deck/gd-form-logic';
import { GD_FORM } from '../../../ui/src/glass-deck/gd-form-spec';
import type { useGdPanelExchange } from './use-gd-panel-exchange';

// A tiny React: refs that persist across "renders", and layout effects run on a "commit" when their deps changed.
const rt = vi.hoisted(() => ({
  refs: [] as { current: unknown }[],
  index: 0,
  pending: [] as { run: () => unknown; deps: unknown[] }[],
  last: [] as { deps: unknown[]; cleanup: unknown }[],
  animate: vi.fn(),
  reduced: false,
}));

vi.mock('react', () => ({
  useRef: (initial: unknown) => {
    const at = rt.index++;
    rt.refs[at] ??= { current: initial };
    return rt.refs[at];
  },
  useCallback: (fn: unknown) => fn,
  useLayoutEffect: (run: () => unknown, deps: unknown[]) => rt.pending.push({ run, deps }),
}));
vi.mock('@gymos/ui', () => ({
  GD_FORM,
  gdAnimate: rt.animate,
  gdExchangeMoves,
  gdSpringCurve: () => ({ durationMs: 492 }),
  gdSpringEasing: () => 'spring',
  useReducedMotion: () => rt.reduced,
}));

class FakeElement {
  attrs = new Map<string, string>();
  removed: string[] = [];
  children: FakeElement[] = [];
  removeAttribute(name: string) {
    this.removed.push(name);
  }
  querySelectorAll() {
    return this.children;
  }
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

/** One render of the hook, then its commit (a layout effect runs when its deps changed; `strict` runs it twice, as Strict Mode does on mount). */
const commit = async (key: string, strict = false) => {
  const { useGdPanelExchange } = await import('./use-gd-panel-exchange');
  rt.index = 0;
  rt.pending = [];
  hook = useGdPanelExchange(key, 1, true);
  hook.arrive.current = incoming as never;
  hook.leave.current = layer as never;
  rt.pending.forEach((e, i) => {
    const before = rt.last[i];
    const first = before === undefined;
    if (!first && before.deps.every((d, k) => d === e.deps[k])) return;
    if (typeof before?.cleanup === 'function') (before.cleanup as () => void)();
    let cleanup = e.run();
    if (strict && first) {
      if (typeof cleanup === 'function') (cleanup as () => void)();
      cleanup = e.run();
    }
    rt.last[i] = { deps: e.deps, cleanup };
  });
};

const deferred = () => {
  let done: () => void = () => undefined;
  const promise = new Promise<void>((resolve) => (done = resolve));
  return { promise, done };
};

beforeEach(() => {
  rt.refs.length = 0;
  rt.last.length = 0;
  rt.animate.mockReset();
  rt.reduced = false;
  layer = new FakeHTMLElement();
  incoming = new FakeElement();
});

describe('the content exchange (doc 9.10)', () => {
  it('does not play on mount, also when Strict Mode runs the effect twice', async () => {
    await commit('signin', true);
    expect(rt.animate).not.toHaveBeenCalled();
  });

  it('plays once on a change of key, also under Strict Mode, with the doc timings', async () => {
    await commit('signin');
    await commit('forgot', true);
    const incomingRun = rt.animate.mock.calls.find((c) => c[0] === incoming);
    expect(incomingRun?.[2]).toMatchObject({ delay: 100, dur: 492 });
    expect(incomingRun?.[1]).toEqual([
      { opacity: 0, transform: 'translateX(16px)' },
      { opacity: 1, transform: 'none' },
    ]);
    expect(rt.animate.mock.calls.filter((c) => c[0] === incoming)).toHaveLength(1);
  });

  it('shows the old content as a copy with its identity stripped, inert, fading out over 100 ms', async () => {
    rt.animate.mockReturnValue(new Promise(() => undefined));
    await commit('signin');
    const old = new FakeElement();
    old.children = [new FakeElement()];
    hook.onLeave('signin', old as never);
    await commit('forgot');
    expect(layer.content).toEqual([old]);
    expect(layer.inert).toBe(true);
    expect(old.removed).toEqual(expect.arrayContaining(['id', 'name', 'for']));
    expect(old.children[0]?.removed).toEqual(expect.arrayContaining(['id', 'name', 'for']));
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
    await commit('a');
    hook.onLeave('a', new FakeElement() as never);
    await commit('b');
    const bCopy = new FakeElement();
    hook.onLeave('b', bCopy as never);
    await commit('c');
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

  it('under reduced motion it is a cut: a 120 ms fade in, no leaving copy', async () => {
    rt.reduced = true;
    await commit('signin');
    hook.onLeave('signin', new FakeElement() as never);
    await commit('forgot');
    expect(layer.content).toEqual([]);
    expect(rt.animate.mock.calls.every((c) => c[0] !== layer)).toBe(true);
    expect(rt.animate.mock.calls[0]?.[3]).toEqual({ reduced: true });
  });
});
