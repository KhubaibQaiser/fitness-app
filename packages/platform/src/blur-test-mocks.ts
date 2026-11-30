/**
 * Test-only stand-ins for the native modules the glass surfaces import, so `test-renderer` can render
 * them in node: every native view is a host element named after it, whose props the tests read.
 * Each `*.test.ts` passes these to `vi.mock`.
 */
export const reactNativeMock = (version: () => number | string) => ({
  Platform: {
    get Version() {
      return version();
    },
  },
  StyleSheet: { absoluteFill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } },
  useWindowDimensions: () => ({ width: 390, height: 844 }),
  View: 'View',
});

export const tamaguiMock = () => ({
  YStack: 'YStack',
  useThemeName: () => 'light',
  useTheme: () =>
    new Proxy({}, { get: (_target, key) => ({ get: () => `var(--${String(key)})` }) }),
});

/** `@gymos/ui`'s glass rules are real; the rest of its barrel needs native modules. */
export const gymosUiMock = async () => ({
  ...(await import('../../ui/src/glass/rules')),
  ...(await import('../../ui/src/glass/web-css')),
});
