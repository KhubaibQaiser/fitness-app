import { gdVar } from '@gymos/ui';

export const CLIENTS_STYLE_HREF = 'gd-clients';

/** The class the column and the full-screen note carry, so the rings below replace the app's global one there. */
export const CLIENTS_RING_CLASS = 'gd-clients';

// `focus` and `on-lens` are the theme's variables: one set of rules serves both themes (ADR-0028 W1b).
const rings = (): string => {
  const at = `.${CLIENTS_RING_CLASS}`;
  return (
    // The default ring: 2 px `focus`, 3 px inside the control (shared 12).
    // Not a button that rings itself (the shared header button, "New client").
    `${at} [role=button]:not([data-gd-button-ring]):focus-visible,${at} [role=link]:not([data-gd-button-ring]):focus-visible{outline:2px solid ${gdVar('focus')};outline-offset:-3px;}` +
    // A chip (shared 9.1) and a row (9.16, on the row's radius): 2 px inside.
    `${at} [role=group] [role=button]:focus-visible{outline-offset:-2px;}` +
    `${at} [role=listitem] [role=button]:focus-visible{outline-offset:-2px;border-radius:20px;}` +
    // The order button, at the end of the search row: 2 px inside its 44 px well (5.3).
    `${at} [role=button][aria-label^="Order:"]:focus-visible{outline-offset:-2px;}` +
    // The clear button: round, around its 28 px disc (shared 9.17).
    `${at} [aria-label="Clear search"]:focus-visible{outline-offset:-8px;border-radius:50%;}` +
    // A note's primary button is on the lens colour: `on-lens`, 4 px inside (shared 9.2).
    `${at} [role=status] [role=button]:focus-visible{outline-color:${gdVar('onLens')};outline-offset:-4px;}`
  );
};

/** Web: the roster's focus rings, which a style prop cannot write (`:focus-visible`). The dock keeps its own. */
export const clientsWebCss = (): string => rings();
