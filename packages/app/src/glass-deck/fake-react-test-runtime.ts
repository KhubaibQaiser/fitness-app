/**
 * Test support, not production code: a tiny React for hook and component tests (this package has no renderer).
 * Refs, state and memo slots persist across `render` calls by call order; `commit` runs the effects whose deps
 * changed (layout effects first); `commit` updates Effect Event callbacks before effects, and `unmount` runs every cleanup.
 *
 * Every way it differs from React:
 * - Effects: on a re-run each effect does its own cleanup then its own setup, one effect at a time; React runs
 *   every cleanup of the commit first, then every setup.
 * - Deps are compared with `===`, React uses `Object.is` (so `NaN` and `-0` differ here).
 * - `useImperativeHandle` takes its deps as the ref plus the given list, and runs as a layout effect; React
 *   re-runs it when the list changes, and with no list on every commit.
 * - `setState` only stores the value: nothing re-renders. A test calls `render` and `commit` again to see it.
 *   An updater function is applied at once.
 * - Strict Mode is `commit({ strict: true })`: a first effect runs setup, cleanup, setup. React does that for
 *   every effect of the tree on mount in development, and not on later commits.
 * - No scheduling or batching, no context providers (`createContext` and `useContext` give the default value),
 *   no `key`, no refs attached by rendering: a test sets `ref.current` itself.
 */
type Cleanup = (() => void) | undefined;
type Pending = { layout: boolean; run: () => unknown; deps: readonly unknown[] | undefined };
type Mounted = { deps: readonly unknown[] | undefined; cleanup: Cleanup };

const rt = {
  slots: [] as unknown[],
  index: 0,
  rendering: false,
  effectEvents: [] as (() => void)[],
  pending: [] as Pending[],
  mounted: [] as (Mounted | undefined)[],
};

const slot = <T>(init: () => T): T => {
  const at = rt.index++;
  rt.slots[at] ??= init();
  return rt.slots[at] as T;
};

const same = (a: readonly unknown[] | undefined, b: readonly unknown[] | undefined) => {
  if (a === undefined || b === undefined) return false;
  return a.length === b.length && a.every((v, k) => v === b[k]);
};

const memo = <T>(make: () => T, deps: readonly unknown[]): T => {
  const held = slot(() => ({
    deps: undefined as readonly unknown[] | undefined,
    value: undefined as T,
  }));
  if (!same(held.deps, deps)) {
    held.deps = deps;
    held.value = make();
  }
  return held.value;
};

export const fakeReact = {
  createContext: <T>(value: T) => ({ value, Provider: 'Provider' }),
  useContext: <T>(context: { value: T }) => context.value,
  useRef: <T>(initial: T) => slot(() => ({ current: initial })),
  useState: <T>(initial: T | (() => T)) => {
    const held = slot(() => ({
      value: typeof initial === 'function' ? (initial as () => T)() : initial,
    }));
    return [
      held.value,
      (next: T | ((now: T) => T)) => {
        held.value = typeof next === 'function' ? (next as (now: T) => T)(held.value) : next;
      },
    ] as const;
  },
  useSyncExternalStore: <T>(_subscribe: unknown, read: () => T) => read(),
  useMemo: memo,
  useCallback: <T>(fn: T, deps: readonly unknown[]) => memo(() => fn, deps),
  useEffectEvent: <Args extends unknown[], Result>(callback: (...args: Args) => Result) => {
    const held = slot(() => ({ callback }));
    rt.effectEvents.push(() => {
      held.callback = callback;
    });
    return (...args: Args) => {
      if (rt.rendering) throw new Error('Cannot call an Effect Event during render');
      const { callback: committed } = held;
      return committed(...args);
    };
  },
  useEffect: (run: () => unknown, deps?: readonly unknown[]) =>
    rt.pending.push({ layout: false, run, deps }),
  useLayoutEffect: (run: () => unknown, deps?: readonly unknown[]) =>
    rt.pending.push({ layout: true, run, deps }),
  useImperativeHandle: (ref: unknown, make: () => unknown, deps?: readonly unknown[]) =>
    rt.pending.push({
      layout: true,
      deps: [ref, ...(deps ?? [])],
      run: () => {
        if (typeof ref === 'function') (ref as (v: unknown) => void)(make());
        else if (ref !== null && ref !== undefined) (ref as { current: unknown }).current = make();
        return () => {
          if (typeof ref === 'function') (ref as (v: unknown) => void)(null);
          else if (ref !== null && ref !== undefined) (ref as { current: unknown }).current = null;
        };
      },
    }),
};

export const resetRuntime = () => {
  rt.slots = [];
  rt.index = 0;
  rt.rendering = false;
  rt.effectEvents = [];
  rt.pending = [];
  rt.mounted = [];
};

/** One render: runs `hook` with the slots in call order and collects its effects. */
export const render = <T>(hook: () => T): T => {
  rt.index = 0;
  rt.effectEvents = [];
  rt.pending = [];
  rt.rendering = true;
  try {
    return hook();
  } finally {
    rt.rendering = false;
  }
};

const runEffect = (p: Pending, at: number, strict: boolean) => {
  const before = rt.mounted[at];
  const first = before === undefined;
  if (!first && same(before.deps, p.deps)) return;
  before?.cleanup?.();
  let cleanup = p.run() as Cleanup;
  if (strict && first) {
    cleanup?.();
    cleanup = p.run() as Cleanup;
  }
  rt.mounted[at] = { deps: p.deps, cleanup: typeof cleanup === 'function' ? cleanup : undefined };
};

/** The commit after a render: layout effects, then the others, each only if its deps changed. `strict` runs a first effect twice. */
export const commit = ({ strict = false }: { strict?: boolean } = {}) => {
  for (const update of rt.effectEvents) update();
  const all = rt.pending.map((p, at) => ({ p, at }));
  for (const { p, at } of all) if (p.layout) runEffect(p, at, strict);
  for (const { p, at } of all) if (!p.layout) runEffect(p, at, strict);
};

/** Runs every cleanup, as unmounting does. */
export const unmount = () => {
  for (const m of rt.mounted) m?.cleanup?.();
  rt.mounted = [];
};
