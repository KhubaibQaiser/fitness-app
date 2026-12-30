import { ServerInsertedHTMLContext } from 'next/navigation';
import { Fragment, type ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextTamaguiProvider } from './next-tamagui-provider';

/**
 * ADR-0028 W4b: the server render reads no brand, so neither a render nor the build waits on the API. The
 * client half's flush sends the theme CSS once through `useServerInsertedHTML`, with no brand in it: the head
 * script and `TenantBrandSync` put the tenant's brand on the page.
 */

// The web build aliases react-native to react-native-web (next.config.mjs); so does this test.
vi.mock('react-native', () => vi.importActual('react-native-web'));
// The barrel's components pull in native-only packages a node test can't load.
// The provider uses the theme flush, the config, and a toast host this render does not exercise.
vi.mock('@gymos/ui', async () => ({
  createThemeStyleFlush: (await import('@gymos/ui/theme-style-flush')).createThemeStyleFlush,
  glassWebCss: () => '',
  tamaguiConfig: (await import('@gymos/ui/tamagui-config')).config,
  ToastHost: () => null,
}));

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('NextTamaguiProvider (the server render)', () => {
  it('reads nothing from the API and sends the theme CSS once, with no brand', () => {
    const fetchSpy = vi.fn(() => Promise.reject(new Error('no fetch expected')));
    vi.stubGlobal('fetch', fetchSpy);
    const inserted: (() => ReactNode)[] = [];
    const body = renderToString(
      <ServerInsertedHTMLContext.Provider value={(callback) => inserted.push(callback)}>
        <NextTamaguiProvider>
          <p>page</p>
        </NextTamaguiProvider>
      </ServerInsertedHTMLContext.Provider>,
    );
    // Next calls the callbacks on every flush; three flushes here.
    const [first = '', ...rest] = [1, 2, 3].map(() =>
      renderToString(
        <>
          {inserted.map((cb, i) => (
            <Fragment key={i}>{cb()}</Fragment>
          ))}
        </>,
      ),
    );
    expect(body).toContain('page');
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(first.match(/id="tamagui-css"/g)).toHaveLength(1);
    expect(first.match(/id="react-native-stylesheet"/g)).toHaveLength(1);
    expect(first.indexOf('id="react-native-stylesheet"')).toBeLessThan(
      first.indexOf('id="tamagui-css"'),
    );
    expect(first).not.toContain('gymos-tenant-brand');
    expect(first).not.toContain('data-tenant-brand');
    for (const later of rest) {
      expect(later).not.toContain('tamagui-css');
      expect(later.match(/id="react-native-stylesheet"/g)).toHaveLength(1);
    }
  });
});
