import { GLASS_DECK_COLORS, type GlassDeckMode } from '@gymos/ui';

export const CLIENTS_STYLE_HREF = 'gd-clients';

/** The class the column and the full-screen note carry, so the rings below replace the app's global one there. */
export const clientsRingClass = (mode: GlassDeckMode): string => `gd-clients-${mode}`;

const rings = (mode: GlassDeckMode): string => {
  const c = GLASS_DECK_COLORS[mode];
  const at = `.${clientsRingClass(mode)}`;
  return (
    // The default ring: 2 px `focus`, 3 px inside the control (shared 12).
    `${at} [role=button]:focus-visible,${at} [role=link]:focus-visible{outline:2px solid ${c.focus};outline-offset:-3px;}` +
    // A chip (shared 9.1) and a row (9.16, on the row's radius): 2 px inside.
    `${at} [role=group] [role=button]:focus-visible{outline-offset:-2px;}` +
    `${at} [role=listitem] [role=button]:focus-visible{outline-offset:-2px;border-radius:20px;}` +
    // The sort button: 3 px outside its 28 px box (5.3).
    `${at} [aria-label^="Order:"]:focus-visible{outline-offset:3px;}` +
    // The clear button: round, around its 28 px disc (shared 9.17).
    `${at} [aria-label="Clear search"]:focus-visible{outline-offset:-8px;border-radius:50%;}` +
    // A note's primary button is on the lens colour: `on-lens`, 4 px inside (shared 9.2).
    `${at} [role=status] [role=button]:focus-visible{outline-color:${c.onLens};outline-offset:-4px;}` +
    // So is "New client", the link in the seat after the title (ruled 2026-12-10).
    `${at} [role=heading]+* [role=link]:focus-visible{outline-color:${c.onLens};outline-offset:-4px;}`
  );
};

/** Web: the roster's focus rings, which a style prop cannot write (`:focus-visible`). The dock keeps its own. */
export const clientsWebCss = (): string => rings('light') + rings('dark');
