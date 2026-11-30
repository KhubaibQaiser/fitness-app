import { act, createElement } from 'react';
import { createRoot, type Root } from 'test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GlassSurfaceKind } from '@gymos/ui';

const ios = vi.hoisted(() => ({ liquid: true, api: true }));

vi.mock('react-native', async () =>
  (await import('./blur-test-mocks')).reactNativeMock(() => '18.0'),
);
vi.mock('tamagui', async () => (await import('./blur-test-mocks')).tamaguiMock());
vi.mock('@gymos/ui', async () => (await import('./blur-test-mocks')).gymosUiMock());
vi.mock('expo-blur', () => ({ BlurView: 'BlurView' }));
vi.mock('expo-glass-effect', () => ({
  GlassView: 'GlassView',
  isLiquidGlassAvailable: () => ios.liquid,
  isGlassEffectAPIAvailable: () => ios.api,
}));

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);

let root: Root;

// The availability is memoised per module, so each case loads a fresh copy.
const render = async (surface: GlassSurfaceKind) => {
  const { GlassSurface } = await import('./blur-surface.ios');
  root = createRoot();
  act(() => {
    root.render(createElement(GlassSurface, { surface, overlay: 'none' }));
  });
  const kinds = (type: string) => root.container.queryAll((n) => n.type === type);
  return { glass: kinds('GlassView'), blur: kinds('BlurView') };
};

const unmount = () => {
  act(() => {
    root.unmount();
  });
};

describe('iOS chooses Liquid Glass or the system material (review N3)', () => {
  beforeEach(() => {
    vi.resetModules();
    ios.liquid = true;
    ios.api = true;
  });

  afterEach(unmount);

  it("draws GlassView on iOS 26, in the app's own mode", async () => {
    const { glass, blur } = await render('topBar');
    expect(blur).toHaveLength(0);
    expect(glass).toHaveLength(1);
    expect(glass[0]?.props.colorScheme).toBe('light');
  });

  it('draws the expo-blur system material before iOS 26, chrome and sheet apart', async () => {
    ios.liquid = false;
    const chrome = await render('topBar');
    expect(chrome.glass).toHaveLength(0);
    expect(chrome.blur[0]?.props.tint).toBe('systemChromeMaterialLight');
    unmount();
    expect((await render('sheet')).blur[0]?.props.tint).toBe('systemMaterialLight');
  });

  it('keeps to the material when an iOS 26 beta lacks the Liquid Glass API (expo/expo#40911)', async () => {
    ios.api = false;
    const { glass, blur } = await render('topBar');
    expect(glass).toHaveLength(0);
    expect(blur).toHaveLength(1);
  });
});
