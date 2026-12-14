// @vitest-environment jsdom
import { act, Activity, memo } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { ShellPatternMark } from '../../../packages/app/src/features/shell/shell-pattern-mark';
import { ShellPatternRoot } from '../../../packages/app/src/features/shell/shell-pattern-root';
import { useShellPattern } from '../../../packages/app/src/features/shell/use-shell-pattern';

/**
 * ADR-0028 W4-shell. With Cache Components, Next keeps the routes a coach left in hidden Activity trees and shows
 * one again without rendering it. The shell must still take the pattern of the route on show: `/` → `/clients`
 * → `/` shows `/`, not the `/clients` the last render wrote (found in the W4-shell probe).
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Memoised, as Next's cached segments are: revealing one does not render it again.
const TodaySlot = memo(() => <ShellPatternMark pattern="/" />);
const ClientsSlot = memo(() => <ShellPatternMark pattern="/clients" />);

const seen: (string | null)[] = [];
const Frame = () => {
  const pattern = useShellPattern();
  seen.push(pattern);
  return <p data-testid="frame">{pattern}</p>;
};

let root: Root | undefined;
afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  seen.length = 0;
  document.body.replaceChildren();
});

const show = (on: '/' | '/clients') => (
  <ShellPatternRoot
    chrome={
      <>
        <Activity mode={on === '/' ? 'visible' : 'hidden'}>
          <TodaySlot />
        </Activity>
        <Activity mode={on === '/clients' ? 'visible' : 'hidden'}>
          <ClientsSlot />
        </Activity>
      </>
    }
  >
    <Frame />
  </ShellPatternRoot>
);

const frame = () => document.querySelector('[data-testid="frame"]')?.textContent;

describe('the shell pattern with routes kept hidden', () => {
  it('follows the route on show, / → /clients → /', () => {
    const host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
    act(() => root?.render(show('/')));
    expect(frame()).toBe('/');
    act(() => root?.render(show('/clients')));
    expect(frame()).toBe('/clients');
    act(() => root?.render(show('/')));
    expect(frame()).toBe('/');
  });

  it('has the pattern in the first pass, so the server render draws the right frame', () => {
    const host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
    act(() => root?.render(show('/clients')));
    expect(seen[0]).toBe('/clients');
  });
});
