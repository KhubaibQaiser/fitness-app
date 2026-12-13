// @vitest-environment jsdom
import { act, Suspense, use, type ReactNode } from 'react';
import { createRoot, hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { ShellPatternMark } from '../../../packages/app/src/features/shell/shell-pattern-mark';
import { ShellPatternRoot } from '../../../packages/app/src/features/shell/shell-pattern-root';
import { useAppChrome } from '../../../packages/app/src/features/shell/use-app-chrome';

/**
 * ADR-0028 W4-shell fix. With Cache Components on, the `@chrome` slot is a lazily loaded segment and can suspend
 * while the shell hydrates; React then renders the frame before the slot has named the pattern. The frame must wait
 * for the slot (suspend), not throw, and the server's frame stays on screen meanwhile.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const Frame = () => <p data-testid="frame">{useAppChrome().pathname}</p>;

// A slot whose segment has not arrived yet: it names its pattern once `arrived` settles.
const LateSlot = ({ arrived, pattern }: { arrived: Promise<void>; pattern: string }) => {
  use(arrived);
  return <ShellPatternMark pattern={pattern} />;
};
const tree = (chrome: ReactNode) => (
  <ShellPatternRoot chrome={<Suspense fallback={null}>{chrome}</Suspense>}>
    <Frame />
  </ShellPatternRoot>
);

const errors: unknown[] = [];
let root: Root | undefined;
afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  errors.length = 0;
  document.body.replaceChildren();
});
const later = () => {
  let arrive: () => void = () => undefined;
  const arrived = new Promise<void>((resolve) => (arrive = resolve));
  return { arrived, arrive };
};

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
    root = createRoot(host, {
      onUncaughtError: (e) => errors.push(e),
      onCaughtError: (e) => errors.push(e),
    });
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
    expect(errors).toEqual([]);
  });

  it('keeps the server’s frame on screen while the slot hydrates late', async () => {
    const host = document.createElement('div');
    host.innerHTML = renderToString(tree(<ShellPatternMark pattern="/tools" />));
    document.body.append(host);
    const served = host.querySelector('[data-testid="frame"]');
    expect(served?.textContent).toBe('/tools');
    const { arrived, arrive } = later();
    await act(() => {
      root = hydrateRoot(host, tree(<LateSlot arrived={arrived} pattern="/tools" />), {
        onUncaughtError: (e) => errors.push(e),
        onCaughtError: (e) => errors.push(e),
        onRecoverableError: (e) => errors.push(e),
      });
      return Promise.resolve();
    });
    // Still the server's node, still drawn, while the slot is pending.
    expect(host.querySelector('[data-testid="frame"]')).toBe(served);
    expect(served?.textContent).toBe('/tools');
    await act(() => {
      arrive();
      return Promise.resolve();
    });
    expect(host.querySelector('[data-testid="frame"]')).toBe(served);
    expect(errors).toEqual([]);
  });
});
