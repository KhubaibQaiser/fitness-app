import { createElement, type ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * ADR-0028 W3: the coach layout reads nothing from the request and calls no API. It draws the shell for every
 * address, so a live hint with no session cookie reaches `GateGuard` (which handles the 401), and a failed sign-out
 * with the API down is not a 500 (issue 467). `next/headers` is not mocked: outside a request, reading a cookie
 * throws, so a layout that still reads one fails here.
 */
vi.mock('../app/(coach)/coach-shell', () => ({
  CoachShell: ({ chrome, children }: { chrome: ReactNode; children: ReactNode }) =>
    createElement('div', { 'data-testid': 'shell' }, chrome, children),
}));

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('CoachLayout', () => {
  it('draws the shell around its children with no request context and no API call', async () => {
    const fetchSpy = vi.fn(() => Promise.reject(new Error('API unreachable')));
    vi.stubGlobal('fetch', fetchSpy);
    const { default: CoachLayout } = await import('../app/(coach)/layout');

    // Not awaited: a layout that is async (it reads the request) is a Promise here, not an element.
    const tree = CoachLayout({
      // The `@chrome` slot, which names the route pattern the shell draws from (ADR-0028 W4-shell).
      chrome: createElement('i', null, 'slot'),
      children: createElement('p', null, 'child'),
    });
    expect(tree).not.toBeInstanceOf(Promise);
    const html = renderToString(tree);

    expect(html).toContain('data-testid="shell"');
    expect(html).toContain('<i>slot</i><p>child</p>');
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
