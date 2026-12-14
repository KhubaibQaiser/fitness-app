import { gdVar } from '@gymos/ui';

export const NOT_FOUND_STYLE_HREF = 'gd-not-found';

/** The class the 404's window carries, so the sky under it draws no top vignette. */
export const NOT_FOUND_SKY_CLASS = 'gd-nf-sky';

/** The class the 404's buttons carry, so the rings below replace the app's global one there. */
export const NOT_FOUND_RING_CLASS = 'gd-nf-ring';

/**
 * Web: the 404's focus rings (shared 12, inbox design.md 9.3), which a style prop cannot write. The quiet
 * button takes the default 2 px `focus` ring 3 px inside; the first button, the `btn2` on the lens colour,
 * takes `on-lens` 4 px inside.
 */
export const notFoundWebCss = (): string =>
  // The prototype's sky has no vignette and its page veil is faded out on the 404 (inbox design.md 3.6).
  // ponytail: hidden from here, not by a sky prop, to stay clear of PR 398's change to sky.tsx; move it to a
  // prop once that lands.
  `.${NOT_FOUND_SKY_CLASS} .gd-vig{display:none;}` +
  `.${NOT_FOUND_RING_CLASS} [role=link]:focus-visible{outline:2px solid ${gdVar('focus')};outline-offset:-3px;}` +
  `.${NOT_FOUND_RING_CLASS} [role=link]:first-child:focus-visible{outline-color:${gdVar('onLens')};outline-offset:-4px;}`;
