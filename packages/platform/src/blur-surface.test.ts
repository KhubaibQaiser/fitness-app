import { act, createElement } from 'react';
import { createRoot, type Root } from 'test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GlassOverlay, GlassSurfaceKind } from '@gymos/ui';

vi.mock('react-native', async () => (await import('./blur-test-mocks')).reactNativeMock(() => 0));
vi.mock('tamagui', async () => (await import('./blur-test-mocks')).tamaguiMock());
vi.mock('@gymos/ui', async () => (await import('./blur-test-mocks')).gymosUiMock());

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);

const { GlassSurface } = await import('./blur-surface');
const { setSolidBars } = await import('./reduce-transparency');

let root: Root;

/** The web surface's host element: the attributes the glass stylesheet keys on. */
const surfaceOf = (surface: GlassSurfaceKind, overlay: GlassOverlay) => {
  root = createRoot();
  act(() => {
    root.render(createElement(GlassSurface, { surface, overlay }));
  });
  const host = root.container.queryAll((n) => n.props.className === 'gymos-glass')[0];
  if (!host) throw new Error('no glass host rendered');
  return host;
};

const unmount = () => {
  act(() => {
    root.unmount();
  });
};

describe('web GlassSurface wiring (review N3)', () => {
  afterEach(() => {
    setSolidBars(false);
    unmount();
  });

  it('is glass with nothing asking for solid, and carries the tier and stylesheet', () => {
    const host = surfaceOf('topBar', 'none');
    expect(host.props['data-glass-look']).toBe('glass');
    expect(host.props['data-glass-tier']).toBe('chrome');
    // The mode is the <html> theme class, not an attribute written while drawing (ADR-0028 Decision 5.3).
    expect(host.props).not.toHaveProperty('data-glass-mode');
    const style = host.queryAll((n) => n.type === 'style')[0];
    expect(style?.props.href).toBe('gymos-glass');
    expect(style?.children).toEqual([expect.stringContaining('var(--glassFallback)')]);
  });

  it('turns solid when "Solid bars" is on', () => {
    setSolidBars(true);
    expect(surfaceOf('topBar', 'none').props['data-glass-look']).toBe('solid');
  });

  it('follows the overlay: the tab bar goes solid under a sheet, the sticky header stays glass', () => {
    expect(surfaceOf('tabBar', 'sheet').props['data-glass-look']).toBe('solid');
    unmount();
    expect(surfaceOf('stickyHeader', 'sheet').props['data-glass-look']).toBe('glass');
  });
});
