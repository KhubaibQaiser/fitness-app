/**
 * Test support: a tiny React for hook tests (this package has no renderer). Refs, state and memo slots persist
 * across `render` calls by call order; `commit` runs the effects whose deps changed (layout effects first), and
 * `unmount` runs every cleanup. Not React: no scheduling, no batching, no Strict Mode unless `commit({ strict })`.
 */
type Cleanup = (() => void) | undefined;
type Pending = { layout: boolean; run: () => unknown; deps: readonly unknown[] | undefined };
type Mounted = { deps: readonly unknown[] | undefined; cleanup: Cleanup };

const rt = {
  slots: [] as unknown[],
  index: 0,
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
  createContext: <T>(value: T) => ({ value }),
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
  useMemo: memo,
  useCallback: <T>(fn: T, deps: readonly unknown[]) => memo(() => fn, deps),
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
  rt.pending = [];
  rt.mounted = [];
};

/** One render: runs `hook` with the slots in call order and collects its effects. */
export const render = <T>(hook: () => T): T => {
  rt.index = 0;
  rt.pending = [];
  return hook();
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
  const all = rt.pending.map((p, at) => ({ p, at }));
  for (const { p, at } of all) if (p.layout) runEffect(p, at, strict);
  for (const { p, at } of all) if (!p.layout) runEffect(p, at, strict);
};

/** Runs every cleanup, as unmounting does. */
export const unmount = () => {
  for (const m of rt.mounted) m?.cleanup?.();
  rt.mounted = [];
};
