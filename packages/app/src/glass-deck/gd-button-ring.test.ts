import { describe, expect, it, vi } from 'vitest';

vi.mock('@gymos/ui', () => ({
  GLASS_DECK_COLORS: { light: { onLens: '#ffffff' }, dark: { onLens: '#0c1f23' } },
}));

const { GD_BUTTON_RING_CSS } = await import('./gd-button-ring');

describe("the header button's focus ring (shared 9.2), written by the button and not by a screen", () => {
  it('is `on-lens`, 2 px, 4 px inside, in each theme', () => {
    expect(GD_BUTTON_RING_CSS).toContain(
      '[data-gd-button-ring=light]:focus-visible{outline:2px solid #ffffff;outline-offset:-4px}',
    );
    expect(GD_BUTTON_RING_CSS).toContain(
      '[data-gd-button-ring=dark]:focus-visible{outline:2px solid #0c1f23;outline-offset:-4px}',
    );
  });
});
