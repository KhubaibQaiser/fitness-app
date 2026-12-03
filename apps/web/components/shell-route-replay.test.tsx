// @vitest-environment jsdom
import { act, createElement, useLayoutEffect, useState, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { useNavTransition } from '../../../packages/app/src/features/shell/use-nav-transition';

/**
 * The route's transition class must not outlive the navigation. `AppShell` hands the hook's value to
 * `<ViewTransition default>` around `#main`, and React reads that prop from the shell's last commit: an
 * update inside `#main` does not render the shell again. So the shell itself has to commit `none` right
 * after the navigating commit, or a later transition in the content replays the route animation.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// What the shell committed, in order: the value its `<ViewTransition default>` would hold after each commit.
let committed: string[] = [];
let bumpContent = (): void => {
  throw new Error('Content has not rendered');
};

/** Stands in for a screen inside `#main`: its own state changes without the shell rendering. */
const Content = () => {
  const [n, setN] = useState(0);
  bumpContent = () => setN((v) => v + 1);
  return createElement('span', { 'data-content': true }, n);
};

/** Stands in for `AppShell`: the hook's value goes on the wrapper, as it goes to `default` there. */
const Shell = ({ pathname, children }: { pathname: string; children: ReactNode }) => {
  const transition = useNavTransition(pathname);
  useLayoutEffect(() => {
    committed.push(transition);
  });
  return createElement('div', { id: 'main', 'data-transition': transition }, children);
};

let root: Root | undefined;
let host: HTMLElement | undefined;
// One element for the content, so a shell re-render with a new path bails out of it, as `children` does.
const content = createElement(Content);

const show = (pathname: string) => {
  if (!root) {
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
  }
  const r = root;
  act(() => r.render(createElement(Shell, { pathname, children: content })));
};
const wrapper = () => host?.querySelector('#main')?.getAttribute('data-transition');

afterEach(() => {
  const r = root;
  if (r) act(() => r.unmount());
  host?.remove();
  root = undefined;
  host = undefined;
  committed = [];
});

describe('the route transition class', () => {
  it.each([
    ['/', '/clients', 'nav-peer'],
    ['/clients', '/clients/abc', 'nav-forward'],
    ['/clients/abc', '/clients', 'nav-back'],
  ] as const)('%s to %s commits %s once, then none', (from, to, kind) => {
    show(from);
    expect(committed).toEqual(['none']);
    show(to);
    // The navigating commit carries the class; the shell then commits `none` by itself.
    expect(committed).toEqual(['none', kind, 'none']);
    expect(wrapper()).toBe('none');
  });

  it('is none when a later update inside #main commits', () => {
    show('/clients');
    show('/clients/abc');
    const shellCommits = committed.length;
    act(() => bumpContent());
    expect(host?.querySelector('[data-content]')?.textContent).toBe('1');
    // The content updated without the shell rendering, so the wrapper holds what the shell last committed.
    expect(committed).toHaveLength(shellCommits);
    expect(wrapper()).toBe('none');
  });

  it('stays none, with no further render, when the path does not change', () => {
    show('/clients');
    show('/clients');
    expect(committed).toEqual(['none', 'none']);
  });
});
