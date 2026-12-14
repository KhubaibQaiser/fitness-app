// @vitest-environment jsdom
import { act, Activity, use, useEffect, type ReactNode } from 'react';
import { createRoot, hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ShellPatternMark } from '../../../packages/app/src/features/shell/shell-pattern-mark';
import { ShellPatternRoot } from '../../../packages/app/src/features/shell/shell-pattern-root';
import { useAppChrome } from '../../../packages/app/src/features/shell/use-app-chrome';
import { SHELL_PATTERN_WAIT_MS } from '../../../packages/app/src/features/shell/use-shell-pattern-root';

/**
 * ADR-0028 W4-shell fix. With Cache Components on, the `@chrome` slot is a lazily loaded segment and can suspend
 * while the shell hydrates; React then renders the frame before the slot has named the pattern. The frame must wait
 * for the slot (suspend), not throw, and the server's frame stays on screen meanwhile.
 *
 * The tree is Next's: with `cacheComponents` the layout router wraps every segment, the `@chrome` slot included, in
 * `<Activity mode="visible">` (next/dist/client/components/layout-router.js), and adds a Suspense around a slot
 * only when a `loading.tsx` sits beside the layout, which `app/(coach)/` has not. So the slot here has an Activity
 * and no Suspense of its own. If a `loading.tsx` ever put the slot under a Suspense, an update from above while the
 * slot is pending would blank the whole shell (frame, page and slot) until the slot arrives, with no error reported
 * (found in the PR 500 review's probe): don't add one there.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let hydrated = false;
const Frame = () => {
  const { pathname } = useAppChrome();
  // Runs only once the frame's boundary has hydrated: a page that never finishes hydrating never sets it.
  useEffect(() => {
    hydrated = true;
  }, []);
  return <p data-testid="frame">{pathname}</p>;
};

// A slot whose segment has not arrived yet: it names its pattern once `arrived` settles.
const LateSlot = ({ arrived, pattern }: { arrived: Promise<void>; pattern: string }) => {
  use(arrived);
  return <ShellPatternMark pattern={pattern} />;
};
const tree = (chrome: ReactNode) => (
  <ShellPatternRoot chrome={<Activity mode="visible">{chrome}</Activity>}>
    <Frame />
  </ShellPatternRoot>
);

const errors: unknown[] = [];
const report = {
  onUncaughtError: (e: unknown) => errors.push(e),
  onCaughtError: (e: unknown) => errors.push(e),
  onRecoverableError: (e: unknown) => errors.push(e),
};
let root: Root | undefined;
afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  errors.length = 0;
  hydrated = false;
  document.body.replaceChildren();
});
const later = () => {
  let arrive: () => void = () => undefined;
  const arrived = new Promise<void>((resolve) => (arrive = resolve));
  return { arrived, arrive };
};
const flush = () => act(() => Promise.resolve());

describe('the frame waits for a late @chrome slot', () => {
  it('still throws outside the coach shell, where no slot will ever name a pattern', () => {
    const host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
    expect(() => act(() => root?.render(<Frame />))).toThrow(/needs the @chrome slot/);
  });

  it('suspends instead of throwing, then draws the slot’s pattern', async () => {
    const { arrived, arrive } = later();
    const host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host, report);
    await act(() => {
      root?.render(tree(<LateSlot arrived={arrived} pattern="/clients" />));
      return Promise.resolve();
    });
    expect(errors).toEqual([]);
    expect(host.querySelector('[data-testid="frame"]')).toBeNull();
    // The slot names the pattern, which settles `ready`; React then retries the frame.
    await act(() => {
      arrive();
      return Promise.resolve();
    });
    expect(host.querySelector('[data-testid="frame"]')?.textContent).toBe('/clients');
    expect(hydrated).toBe(true);
    expect(errors).toEqual([]);
  });

  it('keeps the server’s frame on screen while the slot hydrates late, then finishes hydrating', async () => {
    const host = document.createElement('div');
    host.innerHTML = renderToString(tree(<ShellPatternMark pattern="/tools" />));
    document.body.append(host);
    const served = host.querySelector('[data-testid="frame"]');
    expect(served?.textContent).toBe('/tools');
    const { arrived, arrive } = later();
    await act(() => {
      root = hydrateRoot(host, tree(<LateSlot arrived={arrived} pattern="/tools" />), report);
      return Promise.resolve();
    });
    // Still the server's node, still drawn, and not yet hydrated while the slot is pending.
    expect(host.querySelector('[data-testid="frame"]')).toBe(served);
    expect(served?.textContent).toBe('/tools');
    expect(hydrated).toBe(false);
    await act(() => {
      arrive();
      return Promise.resolve();
    });
    // Without the boundary in `ShellPatternRoot` the frame's wait climbs to the root, which never finishes
    // hydrating once the slot's Activity has hydrated on its own: no error, but this stays false.
    await flush();
    expect(hydrated).toBe(true);
    expect(host.querySelector('[data-testid="frame"]')).toBe(served);
    expect(errors).toEqual([]);
  });

  it('reports a chrome that never names a pattern in development, instead of waiting silently', async () => {
    vi.useFakeTimers();
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const host = document.createElement('div');
      document.body.append(host);
      root = createRoot(host, report);
      await act(() => {
        root?.render(tree(null));
        return Promise.resolve();
      });
      expect(host.querySelector('[data-testid="frame"]')).toBeNull();
      await act(async () => {
        vi.advanceTimersByTime(SHELL_PATTERN_WAIT_MS - 1);
        await Promise.resolve();
      });
      expect(logged).not.toHaveBeenCalled();
      await act(async () => {
        vi.advanceTimersByTime(1);
        await Promise.resolve();
      });
      expect(logged).toHaveBeenCalledTimes(1);
      expect(String(logged.mock.calls[0]?.[0])).toMatch(/no @chrome slot named a route pattern/);
      expect(errors).toEqual([]);
    } finally {
      logged.mockRestore();
      vi.useRealTimers();
    }
  });

  it('stays quiet once the slot has named the pattern', async () => {
    vi.useFakeTimers();
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const host = document.createElement('div');
      document.body.append(host);
      root = createRoot(host, report);
      await act(() => {
        root?.render(tree(<ShellPatternMark pattern="/" />));
        return Promise.resolve();
      });
      await act(async () => {
        vi.advanceTimersByTime(SHELL_PATTERN_WAIT_MS);
        await Promise.resolve();
      });
      expect(logged).not.toHaveBeenCalled();
    } finally {
      logged.mockRestore();
      vi.useRealTimers();
    }
  });
});
