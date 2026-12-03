import { BAR_MEDIA, BELOW_TABLET, PALETTE_MEDIA } from './shell-layout';

/** React hoists and dedupes the shell's `<style>` by this href, so it is in the server HTML. */
export const SHELL_STYLE_HREF = 'gymos-shell';

// AppScreen writes `data-stuck` once the header has reached the bar (always, when nothing scrolls above it).
// Until then the header is in the flow with no glass and the bar keeps its own. Nothing animates the swap.
const BAR_UNDER_PINNED = ':root:has(.gymos-pinned-header[data-stuck]) [data-top-bar]';

/**
 * The top bar's height without the safe-area inset, one constant per width. Phones: 56, the F6 mock's
 * `.wtop` (110 px with 54 px of status area) and the owner's ruling O160; Today's mock draws 52 there.
 * From 744 px: 64, both mocks' `.tbar`.
 */
export const TOP_BAR_PHONE_PX = 56;
export const TOP_BAR_WIDE_PX = 64;
/** The same two heights as a Tamagui value: the phone height, then the wide one from 744 px. */
export const TOP_BAR_MIN_HEIGHT = `${TOP_BAR_PHONE_PX}px tablet:${TOP_BAR_WIDE_PX}px desktop:${TOP_BAR_WIDE_PX}px`;

const PINNED_PHONE_CSS =
  // Its own view-transition group, so moving rows (named groups paint above the root) never cover it. How it
  // leaves and arrives on a route change is in SHELL_CSS, with the bars.
  `.gymos-pinned-header{position:sticky!important;top:calc(${TOP_BAR_PHONE_PX}px + env(safe-area-inset-top));view-transition-name:shell-pinned}` +
  // The observed line sits the bar's height above the header, so it leaves the top as the header pins.
  `.gymos-pinned-sentinel{top:calc(-${TOP_BAR_PHONE_PX}px - env(safe-area-inset-top))!important}` +
  '.gymos-pinned-header:not([data-stuck]) .gymos-pinned-glass{display:none!important}' +
  `.gymos-pinned-header[data-stuck] .gymos-pinned-glass{top:calc(-${TOP_BAR_PHONE_PX}px - env(safe-area-inset-top))!important}` +
  `${BAR_UNDER_PINNED}{background-color:transparent!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;box-shadow:none!important;border-bottom-color:transparent!important}` +
  `${BAR_UNDER_PINNED}::after{display:none!important}`;

const travel = (sign: '' | '-') =>
  `translateX(calc(${sign}1 * var(--motion-distance-travel) * var(--gymos-vt-dir, 1)))`;

// A deeper route's timing (motion.md §4.2): the old page leaves fast, the new one starts once it has left.
const ROUTE_EXIT = 'var(--motion-duration-fast) var(--motion-easing-exit) both';
const ROUTE_ENTER = 'var(--motion-easing-standard) var(--motion-duration-fast) both';
// The tab bar and the pinned strip aren't on every route. `:only-child` is the image of one that is on one
// side of the transition only.
const comesAndGoes = (part: 'old' | 'new', only: boolean) => {
  const side = only ? ':only-child' : ':not(:only-child)';
  return ['shell-tab-bar', 'shell-pinned']
    .map((name) => `::view-transition-${part}(${name})${side}`)
    .join(',');
};

/**
 * The web shell's CSS. The shell picks its navigation by media query (F6 requirement 6), so SSR and
 * hydration draw the same structure; `BAR_MEDIA` is `webShellNav` as CSS. Route transitions are F4's
 * motion (motion.md §4.2): peers crossfade, deeper routes slide, reduced motion is a 120 ms fade.
 */
export const SHELL_CSS = [
  '.gymos-when-bar,.gymos-from-tablet{display:none!important}',
  `@media ${BAR_MEDIA}{.gymos-when-bar{display:flex!important}.gymos-when-sidebar{display:none!important}}`,
  `@media ${PALETTE_MEDIA}{.gymos-from-tablet{display:flex!important}.gymos-below-tablet{display:none!important}}`,
  // Installed to the home screen, both bars pad by the safe-area insets (viewport-fit=cover).
  '.gymos-safe-top{padding-top:env(safe-area-inset-top)}',
  // Content scrolls under the glass top bar: AppScreen's first row is the bar's height (56 or 64, + inset).
  `.gymos-top-spacer{flex-shrink:0;height:calc(${TOP_BAR_PHONE_PX}px + env(safe-area-inset-top))}`,
  `@media ${PALETTE_MEDIA}{.gymos-top-spacer{height:calc(${TOP_BAR_WIDE_PX}px + env(safe-area-inset-top))}}`,
  // The bars and the pinned strip keep their place in a view transition (motion.md: anchored). Each is its
  // own group, above the route's and the rows' groups; while one is on both sides its old image is dropped
  // and the new one drawn at once, so it never fades out with the root or sits under a moving row.
  '[data-top-bar]{view-transition-name:shell-top-bar}',
  '.gymos-tab-bar{view-transition-name:shell-tab-bar}',
  '::view-transition-group(shell-top-bar),::view-transition-group(shell-tab-bar),::view-transition-group(shell-pinned){animation:none}',
  '::view-transition-old(shell-top-bar){display:none}',
  '::view-transition-new(shell-top-bar){animation:none}',
  `${comesAndGoes('old', false)}{display:none}`,
  `${comesAndGoes('new', false)}{animation:none}`,
  // On one side only (a task route has no tab bar, most routes no strip), it fades with the route's timing.
  // It can't slide with its page: a named element is out of the page's group, and CSS alone can't tell it
  // the direction.
  `${comesAndGoes('old', true)}{animation:${ROUTE_EXIT} gymos-vt-out}`,
  `${comesAndGoes('new', true)}{animation:var(--motion-duration-base) ${ROUTE_ENTER} gymos-vt-in}`,
  // Phones: AppScreen's pinned header sticks just under that bar, and the two are one glass surface, so the
  // frame keeps F3's two layers (S02 mock, "Web 390, scrolled"): the header's glass reaches up behind the
  // bar, which drops its own. Wider, the header scrolls with the content on the canvas and the bar keeps
  // its glass. Important beats Tamagui's classes and every glass look.
  `@media ${BELOW_TABLET}{${PINNED_PHONE_CSS}}`,
  '.gymos-safe-bottom{padding-bottom:env(safe-area-inset-bottom)}',
  '.gymos-nav-link{text-decoration:none;display:flex}',
  // Rows and items take the inset ring (F5), so a list never clips it.
  '.gymos-nav-link:focus-visible{outline-offset:-2px}',
  // The selected icon draws bolder, beside the 600 label (F6 requirement 8).
  '.gymos-nav-link[aria-current="page"] svg{stroke-width:2.75px}',
  // The skip link as the mock draws it (N5): off screen until focused, then a raised 44 px chip.
  '.gymos-skip-link{position:absolute;inset-inline-start:10px;top:-200px;z-index:1000;display:inline-flex;align-items:center;min-height:44px;padding:0 16px;border:1px solid var(--borderControlStrong);border-radius:8px;background:var(--bgRaised);box-shadow:0 24px 48px rgba(0,0,0,0.24);color:var(--fgPrimary);font-weight:600;text-decoration:none}',
  '.gymos-skip-link:focus{top:10px}',
  '.gymos-skip-link:focus-visible{outline:2px solid var(--focusRing);outline-offset:2px}',
  // The palette's field sits flush with the dialog's clipped top edge, so its ring goes inside (N9).
  '.gymos-palette-input:focus-visible{outline:2px solid var(--focusRing);outline-offset:-2px}',
  '[dir="rtl"]{--gymos-vt-dir:-1}',
  '::view-transition{pointer-events:none}',
  '@keyframes gymos-vt-out{to{opacity:0}}',
  '@keyframes gymos-vt-in{from{opacity:0}}',
  `@keyframes gymos-vt-to-start{to{transform:${travel('-')}}}`,
  `@keyframes gymos-vt-from-end{from{transform:${travel('')}}}`,
  `@keyframes gymos-vt-to-end{to{transform:${travel('')}}}`,
  `@keyframes gymos-vt-from-start{from{transform:${travel('-')}}}`,
  '::view-transition-old(.nav-peer){animation:var(--motion-duration-base) var(--motion-easing-standard) both gymos-vt-out}',
  '::view-transition-new(.nav-peer){animation:var(--motion-duration-base) var(--motion-easing-standard) both gymos-vt-in}',
  ...(['forward', 'back'] as const).map((dir) => {
    const [out, into] = dir === 'forward' ? ['to-start', 'from-end'] : ['to-end', 'from-start'];
    return (
      `::view-transition-old(.nav-${dir}){animation:${ROUTE_EXIT} gymos-vt-out,${ROUTE_EXIT} gymos-vt-${out}}` +
      `::view-transition-new(.nav-${dir}){animation:var(--motion-duration-base) ${ROUTE_ENTER} gymos-vt-in,var(--motion-duration-slow) ${ROUTE_ENTER} gymos-vt-${into}}`
    );
  }),
  // The named rules above outrank `(*)`, so the tab bar and the strip are named again for the reduced fade.
  '@media (prefers-reduced-motion:reduce){::view-transition-group(*){animation:none}' +
    `::view-transition-old(*),${comesAndGoes('old', true)}{animation:var(--motion-duration-reducedFade) linear both gymos-vt-out}` +
    `::view-transition-new(*),${comesAndGoes('new', true)}{animation:var(--motion-duration-reducedFade) linear both gymos-vt-in}}`,
].join('\n');
