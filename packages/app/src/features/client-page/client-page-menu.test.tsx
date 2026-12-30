// @vitest-environment jsdom
import { act, type ComponentProps } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ClientPageMenu } from './client-page-menu';

vi.mock('tamagui', async () => {
  const { createElement } = await import('react');
  return {
    View: ({
      pointerEvents,
      onPress,
      ...props
    }: ComponentProps<'div'> & { pointerEvents?: string; onPress?: () => void }) =>
      createElement('div', {
        ...props,
        onClick: onPress,
        'data-pointer-events': pointerEvents,
      }),
  };
});
vi.mock('@gymos/platform', () => ({ GlassDeckSurface: 'section' }));
vi.mock('@gymos/ui', () => ({ GdIcon: 'svg' }));

let host: HTMLElement;
let root: Root;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  host = document.createElement('section');
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

const draw = (at: { top: number; end: number } | null, handing: boolean, covered = false) => {
  const menuRef: { current: HTMLElement | null } = { current: null };
  act(() =>
    root.render(
      <ClientPageMenu
        items={[
          { id: 'pdf', label: 'Preparing intake PDF…', icon: 'dl', disabled: true, busy: true },
        ]}
        at={at}
        handing={handing}
        covered={covered}
        menuRef={(node) => {
          menuRef.current = node instanceof HTMLElement ? node : null;
        }}
        desktop={false}
        onItem={vi.fn()}
        onClose={vi.fn()}
      />,
    ),
  );
  return {
    scrim: host.querySelector('.scrim'),
    menu: host.querySelector<HTMLElement>('[role=menu]'),
    menuRef,
  };
};

describe('the More menu (5.11)', () => {
  it('keeps the page dimmed while it leaves for the sheet', () => {
    const { scrim, menu } = draw(null, true);
    expect(scrim?.className).toBe('scrim on');
    expect(scrim?.getAttribute('data-pointer-events')).toBe('auto');
    expect(menu?.className).toBe('menu');
    expect(menu?.getAttribute('aria-hidden')).toBe('true');
  });

  it('drops its dimming without a fade once the sheet has its own', () => {
    expect(draw(null, false, true).scrim?.className).toBe('scrim cut');
  });

  it('lifts the dimming when it only closes', () => {
    const { scrim } = draw(null, false);
    expect(scrim?.className).toBe('scrim');
    expect(scrim?.getAttribute('data-pointer-events')).toBe('none');
  });

  it('shows a turning ring in place of the icon on a busy row', () => {
    const { menu } = draw({ top: 0, end: 0 }, false);
    expect(menu?.querySelector('.spin')).not.toBeNull();
    expect(menu?.querySelector('svg')).toBeNull();
  });

  it('keeps the web element and its positioning available to its owner', () => {
    const { menu, menuRef } = draw({ top: 44, end: 16 }, false);
    expect(menu).not.toBeNull();
    expect(menuRef.current).toBe(menu);
    expect(menu?.style.getPropertyValue('--top')).toBe('44px');
    expect(menu?.style.getPropertyValue('--end')).toBe('16px');
  });
});
