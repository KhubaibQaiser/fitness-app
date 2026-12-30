// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { useInBrowser } from '../../../packages/app/src/components/use-in-browser';

/**
 * The gate every screen's first draw reads: false in the server render and during hydration, true after hydration,
 * and true on the first commit of a client render (a client navigation), with no extra commit. An effect-set flag
 * fails the last case: its first commit is false.
 */
const seen: boolean[] = [];
const Probe = () => {
  const inBrowser = useInBrowser();
  seen.push(inBrowser);
  return <span>{String(inBrowser)}</span>;
};

beforeAll(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
});
afterAll(() => vi.unstubAllGlobals());
afterEach(() => {
  seen.length = 0;
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('useInBrowser', () => {
  it('is false in the server render and during hydration, true after it, with no hydration warning', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const html = renderToString(<Probe />);
    expect(html).toContain('false');
    expect(seen).toEqual([false]);
    seen.length = 0;
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.append(host);
    await act(async () => {
      hydrateRoot(host, <Probe />);
      await Promise.resolve();
    });
    expect(seen[0]).toBe(false);
    expect(seen.at(-1)).toBe(true);
    expect(host.textContent).toBe('true');
    expect(errors).not.toHaveBeenCalled();
  });

  it('is true on the first commit of a fresh client render', async () => {
    const host = document.createElement('div');
    document.body.append(host);
    await act(async () => {
      createRoot(host).render(<Probe />);
      await Promise.resolve();
    });
    expect(seen).toEqual([true]);
    expect(host.textContent).toBe('true');
  });
});
