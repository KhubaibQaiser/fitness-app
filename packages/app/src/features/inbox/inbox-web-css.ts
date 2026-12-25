import { gdSpringEasing, gdVar } from '@gymos/ui';

export const INBOX_STYLE_HREF = 'gd-inbox';

/** The class the column carries, so the rings below replace the app's global one there. */
export const INBOX_CLASS = 'gd-inbox';

const MARK = '[aria-label^="Mark as read"]';

// Variables switch on `html.t_dark`, so no rule keys on a mode.
const rules = (): string => {
  const at = `.${INBOX_CLASS}`;
  const seat = `background-color:${gdVar('field')};box-shadow:inset 0 1px 0 ${gdVar('edgeLo')},inset 0 0 0 1px ${gdVar('edge')};`;
  return (
    // The default ring: 2 px `focus` (shared 12); chips, "Mark all read" and rows 2 px inside (9.3).
    `${at} [role=button]:focus-visible,${at} [role=link]:focus-visible{outline:2px solid ${gdVar('focus')};outline-offset:-2px;}` +
    `${at} [role=listitem] [role=button]{scroll-margin:64px 0 20px;}` +
    `@media (min-width:1024px){${at} [role=listitem] [role=button]{scroll-margin-bottom:104px;}}` +
    `${at} [role=listitem] [role=button]:focus-visible{border-radius:20px;}` +
    // The mark button: round, 6 px inside (5.6).
    `${at} ${MARK}:focus-visible{outline-offset:-6px;border-radius:50%;}` +
    `${at} ${MARK}:focus-visible .ibx-seat{${seat}}` +
    `@media (hover:hover){${at} ${MARK}:hover .ibx-seat{${seat}}}` +
    // A note's primary button is on the lens colour: `on-lens`, 4 px inside (shared 9.2).
    `${at} [role=status] [role=button]:focus-visible{outline-color:${gdVar('onLens')};outline-offset:-4px;}`
  );
};

/**
 * Web: the Inbox's focus rings and the mark button's hover and focus look (5.6, shared 9.28), which a style prop
 * cannot write. The seat's fill and edge come in over 240 ms; the dot goes and the check comes (opacity 240 ms,
 * scale over 390 ms on the control spring curve).
 */
export const inboxWebCss = (): string => {
  const spring = gdSpringEasing('control');
  return (
    rules() +
    `.ibx-seat{transition:background-color 240ms,box-shadow 240ms;}` +
    `.ibx-dot,.ibx-check{transition:opacity 240ms,scale 390ms ${spring};}` +
    `.ibx-check{opacity:0;scale:.4;}` +
    `${MARK}:focus-visible .ibx-dot{opacity:0;scale:.4;}${MARK}:focus-visible .ibx-check{opacity:1;scale:1;}` +
    `@media (hover:hover){${MARK}:hover .ibx-dot{opacity:0;scale:.4;}${MARK}:hover .ibx-check{opacity:1;scale:1;}}` +
    `@media (prefers-reduced-motion:reduce){.ibx-seat,.ibx-dot,.ibx-check{transition-duration:120ms;}}`
  );
};
