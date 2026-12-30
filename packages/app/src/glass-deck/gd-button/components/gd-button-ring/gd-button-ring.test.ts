import { describe, expect, it, vi } from 'vitest';
import { gdVar } from '../../../../../../ui/src/glass-deck/web-vars';

vi.mock('@gymos/ui', () => ({ gdVar }));

const { GD_BUTTON_RING_CSS } = await import('./gd-button-ring');

describe("the header button's focus ring (shared 9.2), written by the button and not by a screen", () => {
  it('is `on-lens`, 2 px, 4 px inside, one rule on the theme variable for both themes', () => {
    expect(GD_BUTTON_RING_CSS).toBe(
      '[data-gd-button-ring]:focus-visible{outline:2px solid var(--gd-on-lens);outline-offset:-4px}',
    );
  });
});
