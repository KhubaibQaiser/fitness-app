import { GD_COMPACT_MIN_PX, GD_SIDE_START, gdSideMoveCss, TABLET_RANGE_MIN_PX } from '@gymos/ui';
import { BELOW_TABLET, PALETTE_MEDIA } from './shell-layout';

/** The plain panel an older screen sits on, in the shell's content area (`PanelFrame`). */
export const OLD_PANEL_CLASS = 'gymos-old-panel';

/** React hoists and dedupes the shell's `<style>` by this href, so it is in the server HTML. */
export const SHELL_STYLE_HREF = 'gymos-shell';

// AppScreen writes `data-stuck` once the header has reached the bar (always, when nothing scrolls above it).
// Until then the header is in the flow with no glass and the bar keeps its own. Nothing animates the swap.
// A page Next keeps hidden (`<Activity>`) stays in the document with its header stuck, and React hides it with an
// inline `display: none`, so a header under one doesn't count (`preserving-ui-state.md`).
const BAR_UNDER_PINNED =
  ':root:has(.gymos-pinned-header[data-stuck]:not([style*="display: none"], [style*="display: none"] *)) [data-top-bar]';

/**
 * The top bar's height without the safe-area inset, one constant per width. Phones: 56, the F6 mock's
 * `.wtop` (110 px with 54 px of status area) and the owner's ruling O160; Today's mock draws 52 there.
 * From 744 px: 64, both mocks' `.tbar`.
 */
export const TOP_BAR_PHONE_PX = 56;
export const TOP_BAR_WIDE_PX = 64;
/** The top bar's height at a window width: the wide one from the tablet edge (744 px), as `TOP_BAR_MIN_HEIGHT` does. */
export const topBarPx = (width: number): number =>
  width >= TABLET_RANGE_MIN_PX ? TOP_BAR_WIDE_PX : TOP_BAR_PHONE_PX;
/** The same two heights as a Tamagui value: the phone height, then the wide one from 744 px. */
export const TOP_BAR_MIN_HEIGHT = `${TOP_BAR_PHONE_PX}px tablet:${TOP_BAR_WIDE_PX}px desktop:${TOP_BAR_WIDE_PX}px`;

const PINNED_PHONE_CSS =
  `.gymos-pinned-header{position:sticky!important;top:calc(${TOP_BAR_PHONE_PX}px + env(safe-area-inset-top))}` +
  // The chips and their glass are view-transition groups, so moving rows (named groups paint above the root)
  // never cover them. Two names, and none on the header: a `view-transition-name` other than none makes an
  // element a backdrop root (CSS View Transitions §2.1.1), which cuts its children's `backdrop-filter` off
  // from the page behind it, so the name sits on the glass surface itself, as the top bar's does. How they leave and arrive on a route change is in SHELL_CSS, with the bars.
  '.gymos-pinned-content{view-transition-name:shell-pinned}' +
  '.gymos-pinned-glass>*{view-transition-name:shell-pinned-glass}' +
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
// The shell's own view-transition groups. The top bar is on every older route; the others come and go.
const COMES_AND_GOES = ['shell-pinned', 'shell-pinned-glass'];
const HELD = ['shell-top-bar', ...COMES_AND_GOES];
const GLASS_COMES_AND_GOES = ['shell-pinned-glass'];
const images = (part: 'group' | 'old' | 'new', names: string[], tail = '') =>
  names.map((name) => `::view-transition-${part}(${name})${tail}`).join(',');
// `:only-child` is the image of a group that is on one side of the transition only.
const oneSide = (part: 'old' | 'new') => images(part, COMES_AND_GOES, ':only-child');

/**
 * The web shell's CSS. An older screen's panel takes the content area by media query (shared 9.33: from
 * x 248 from 1024; under it, above the dock's 84 px and the safe area, 9.3), so SSR and hydration draw the
 * same structure. Route transitions are F4's
 * motion (motion.md §4.2): peers crossfade, deeper routes slide, reduced motion is a 120 ms fade.
 */
export const SHELL_CSS = [
  '.gymos-from-tablet{display:none!important}',
  // Important beats Tamagui's own position class.
  `.${OLD_PANEL_CLASS}{position:absolute!important;top:0;inset-inline:0;bottom:calc(84px + env(safe-area-inset-bottom))}`,
  `@media (min-width:${GD_COMPACT_MIN_PX}px){.${OLD_PANEL_CLASS}{inset-inline-start:${GD_SIDE_START};bottom:0}}`,
  gdSideMoveCss(`.${OLD_PANEL_CLASS}`),
  // The navigation is in the root's picture and is on both sides of every transition: the old picture is
  // dropped and the new one drawn live at once, so its thumb slides without a ghost fading where it was.
  '::view-transition-old(root){display:none}',
  '::view-transition-new(root){animation:none}',
  `@media ${PALETTE_MEDIA}{.gymos-from-tablet{display:flex!important}.gymos-below-tablet{display:none!important}}`,
  // Installed to the home screen, both bars pad by the safe-area insets (viewport-fit=cover).
  '.gymos-safe-top{padding-top:env(safe-area-inset-top)}',
  // Content scrolls under the glass top bar: AppScreen's first row is the bar's height (56 or 64, + inset).
  `.gymos-top-spacer{flex-shrink:0;height:calc(${TOP_BAR_PHONE_PX}px + env(safe-area-inset-top))}`,
  `@media ${PALETTE_MEDIA}{.gymos-top-spacer{height:calc(${TOP_BAR_WIDE_PX}px + env(safe-area-inset-top))}}`,
  // The bars and the pinned strip keep their place in a view transition (motion.md: anchored). Each is its
  // own group, above the route's and the rows' groups; while one is on both sides its old image is dropped
  // and the new one drawn at once, so it never fades out with the root or sits under a moving row.
  // Each name is on the glass surface itself (see PINNED_PHONE_CSS).
  '[data-top-bar]{view-transition-name:shell-top-bar}',
  `${images('group', HELD)}{animation:none}`,
  // A group takes its element's `backdrop-filter` and lives for the whole transition, so a glass that had
  // left kept blurring the new page after its image had faded to 0. The glasses that come and go don't blur
  // while a transition runs; the top bar is on every route and keeps its own.
  `${images('group', GLASS_COMES_AND_GOES)}{backdrop-filter:none}`,
  // With no blur, a row passing behind one of them reads plainly through the tint (#274). Their images take
  // the glass's solid fallback: an image carries the bar's own fade, so the fill leaves with a bar that
  // leaves, and holds under one that stays. Not on the group, which outlives a bar that has faded.
  `${images('old', GLASS_COMES_AND_GOES)},${images('new', GLASS_COMES_AND_GOES)}{background-color:var(--glassFallback)}`,
  // Unconditional, then `:only-child` overrides: the spec allows only `:only-child` after these
  // pseudo-elements, so `:not(:only-child)` was most likely an invalid selector that dropped the whole rule;
  // the old image stayed drawn and reduced motion's `(*)` fade won.
  `${images('old', HELD)}{display:none}`,
  `${images('new', HELD)}{animation:none}`,
  // On one side only (most routes have no strip), it fades with the route's timing.
  // It can't slide with its page: a named element is out of the page's group, and CSS alone can't tell it
  // the direction.
  `${oneSide('old')}{display:block;animation:${ROUTE_EXIT} gymos-vt-out}`,
  `${oneSide('new')}{animation:var(--motion-duration-base) ${ROUTE_ENTER} gymos-vt-in}`,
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
  // The named rules above outrank `(*)`: a group on both sides still holds, and the one-side images are
  // named again for the reduced fade.
  '@media (prefers-reduced-motion:reduce){::view-transition-group(*){animation:none}' +
    `::view-transition-old(*),${oneSide('old')}{animation:var(--motion-duration-reducedFade) linear both gymos-vt-out}` +
    `::view-transition-new(*),${oneSide('new')}{animation:var(--motion-duration-reducedFade) linear both gymos-vt-in}}`,
].join('\n');
