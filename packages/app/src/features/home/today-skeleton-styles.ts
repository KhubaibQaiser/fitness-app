// ponytail: the kit's own number (`QUEUE_ROW_WIDE_PX`, use-queue-row-layout.ts) isn't exported; import it
// when the kit exports it, so the two can't drift.
export const WIDE_PX = 560;

/** React hoists and dedupes the skeleton's `<style>` by this href, so it is in the server HTML. */
export const SKELETON_STYLE_HREF = 'gymos-today-skeleton';
/** The rows' own box, the container the query reads: its width is the width a loaded row measures. */
export const SKELETON_LIST_CLASS = 'gymos-today-skel';
export const SKELETON_WIDE_CLASS = 'gymos-today-skel-wide';
export const SKELETON_NARROW_CLASS = 'gymos-today-skel-narrow';
/** The narrow lead's second reason line. */
export const SKELETON_REASON_LINE_2_CLASS = 'gymos-today-skel-reason-2';

// A heuristic for a length the skeleton can't know: the list width from which the lead's reason is one line (measured: the mock's longest, 40 characters).
export const ONE_LINE_REASON_PX = 363;

/**
 * Web: the skeleton's HTML holds both row shapes and a container query on the list's own width shows one
 * (O66: wide from 560 px of list, whatever the window), so the server's HTML is right from the first frame.
 * The same query drops the narrow lead's second reason line from `ONE_LINE_REASON_PX`.
 */
export const SKELETON_CSS = [
  `.${SKELETON_LIST_CLASS}{container-type:inline-size}`,
  `.${SKELETON_WIDE_CLASS}{display:none!important}`,
  `@container (min-width:${WIDE_PX}px){.${SKELETON_WIDE_CLASS}{display:flex!important}.${SKELETON_NARROW_CLASS}{display:none!important}}`,
  `@container (min-width:${ONE_LINE_REASON_PX}px){.${SKELETON_REASON_LINE_2_CLASS}{display:none!important}}`,
].join('');
