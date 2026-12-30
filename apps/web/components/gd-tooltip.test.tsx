import { renderToString } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

/** The Glass Deck tooltip, web: it renders the control it labels, closed, and React logs no warning. */

vi.mock('react-native', () => vi.importActual('react-native-web'));

const { TamaguiProvider } = await import('tamagui');
const { config } = await import('@gymos/ui/tamagui-config');
const { GdTooltip } = await import('../../../packages/ui/src/glass-deck/gd-tooltip/gd-tooltip');

const errors: unknown[][] = [];
beforeAll(() => {
  vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => errors.push(args));
});
afterAll(() => {
  vi.restoreAllMocks();
});

describe('GdTooltip', () => {
  it('draws the control and keeps the label out of the page until it opens', () => {
    const html = renderToString(
      <TamaguiProvider config={config} defaultTheme="light">
        <GdTooltip label="Collapse sidebar ([)">
          <button type="button" aria-label="Collapse sidebar">
            x
          </button>
        </GdTooltip>
      </TamaguiProvider>,
    );
    expect(html).toContain('aria-label="Collapse sidebar"');
    expect(html).not.toContain('Collapse sidebar ([)');
    expect(errors).toEqual([]);
  });
});
