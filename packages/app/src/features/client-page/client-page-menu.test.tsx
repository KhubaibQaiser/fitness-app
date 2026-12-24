import type { ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('tamagui', () => ({ View: 'div' }));
vi.mock('@gymos/platform', () => ({ GlassDeckSurface: 'section' }));
vi.mock('@gymos/ui', () => ({ GdIcon: 'svg' }));

const { ClientPageMenu } = await import('./client-page-menu');

const draw = (at: { top: number; end: number } | null, handing: boolean, covered = false) => {
  const tree = ClientPageMenu({
    items: [{ id: 'pdf', label: 'Preparing intake PDF…', icon: 'dl', disabled: true, busy: true }],
    at,
    handing,
    covered,
    menuRef: { current: null },
    desktop: false,
    onItem: vi.fn(),
    onClose: vi.fn(),
  }) as ReactElement<{ children: ReactElement<Record<string, never>>[] }>;
  const [scrim, menu] = tree.props.children;
  return {
    scrim: scrim?.props as Record<string, unknown>,
    menu: menu?.props as Record<string, unknown>,
  };
};

describe('the More menu (5.11)', () => {
  it('keeps the page dimmed while it leaves for the sheet', () => {
    const { scrim, menu } = draw(null, true);
    expect(scrim).toMatchObject({ className: 'scrim on', pointerEvents: 'auto' });
    expect(menu).toMatchObject({ className: 'menu', 'aria-hidden': true });
  });
  it('drops its dimming without a fade once the sheet has its own', () => {
    expect(draw(null, false, true).scrim).toMatchObject({ className: 'scrim cut' });
  });
  it('lifts the dimming when it only closes', () => {
    expect(draw(null, false).scrim).toMatchObject({ className: 'scrim', pointerEvents: 'none' });
  });
  it('shows a turning ring in place of the icon on a busy row', () => {
    const text = JSON.stringify(draw({ top: 0, end: 0 }, false).menu);
    expect(text).toContain('"className":"spin"');
    expect(text).not.toContain('"type":"svg"');
  });
});
