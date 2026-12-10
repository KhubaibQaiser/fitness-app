import { describe, expect, it } from 'vitest';
import { GLASS_DECK_COLORS } from './colors';
import { GD_SKELETON } from './gd-controls-spec';
import { GD_LIST } from './gd-list-logic';
import { gdPartsWebCss } from './gd-parts-web-css';

describe("the waiting row's breath on the web (9.8, 9.16)", () => {
  const css = gdPartsWebCss();
  it('breathes to .35 and back, 1.3 s ease-in-out, alternating, forever', () => {
    expect(GD_SKELETON).toMatchObject({ breathOpacity: 0.35, breathMs: 1300 });
    expect(css).toContain('@keyframes gd-breathe{to{opacity:0.35}}');
    expect(css).toContain(
      '.gd-breathe{animation:gd-breathe 1300ms ease-in-out infinite alternate}',
    );
  });
  it('does not breathe under reduced motion', () => {
    expect(css).toContain('.gd-rm.gd-breathe{animation:none}');
  });
});

describe("the list row's focus ring (9.16, section 12), carried by the row on every screen", () => {
  const css = gdPartsWebCss();
  it.each(['light', 'dark'] as const)(
    '%s: 2 px `focus`, 2 px inside, on the row radius',
    (mode) => {
      expect(css).toContain(
        `[role=listitem] [data-gd-row=${mode}]:focus-visible{outline:2px solid ${GLASS_DECK_COLORS[mode].focus};outline-offset:-2px;border-radius:${GD_LIST.row.radius}px}`,
      );
    },
  );
});
