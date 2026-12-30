import { act, createElement } from 'react';
import { createRoot, type Root } from 'test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GlassLook, GlassTier } from '@gymos/ui';

vi.mock('tamagui', async () => (await import('./blur-test-mocks')).tamaguiMock());
vi.mock('@gymos/ui', async () => (await import('./blur-test-mocks')).gymosUiMock());

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);

const { GlassSolid } = await import('./blur-solid');

let root: Root;

const paint = (tier: GlassTier, look: GlassLook) => {
  root = createRoot();
  act(() => {
    root.render(createElement(GlassSolid, { tier, look }));
  });
  const [stack] = root.container.queryAll((node) => node.type === 'YStack');
  if (!stack) {
    throw new Error('Expected GlassSolid to render a YStack');
  }
  const props: Record<string, unknown> = stack.props;
  const { backgroundColor, borderColor, borderWidth } = props;
  return { backgroundColor, borderColor, borderWidth };
};

describe('native solid glass paint (review N3, O55)', () => {
  afterEach(() => {
    act(() => {
      root.unmount();
    });
  });

  it.each(['chrome', 'sheet'] as const)(
    '%s: glass.fallback with a border.subtle hairline',
    (tier) => {
      expect(paint(tier, 'solid')).toEqual({
        backgroundColor: '$glassFallback',
        borderColor: '$borderSubtle',
        borderWidth: 1,
      });
    },
  );

  it('draws border.controlStrong edges in high contrast', () => {
    expect(paint('sheet', 'contrast')).toEqual({
      backgroundColor: '$glassFallback',
      borderColor: '$borderControlStrong',
      borderWidth: 1,
    });
  });

  it('paints the solid fallback even when asked for glass, never a tint', () => {
    expect(paint('chrome', 'glass').backgroundColor).toBe('$glassFallback');
  });

  it('keeps the palette scrim a plain scrim with no edge', () => {
    expect(paint('scrim', 'solid')).toEqual({
      backgroundColor: '$scrim',
      borderColor: undefined,
      borderWidth: 0,
    });
  });
});
