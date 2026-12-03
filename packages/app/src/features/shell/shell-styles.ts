import { BAR_MEDIA, BELOW_TABLET, PALETTE_MEDIA } from './shell-layout';

/** React hoists and dedupes the shell's `<style>` by this href, so it is in the server HTML. */
export const SHELL_STYLE_HREF = 'gymos-shell';

// AppScreen writes `data-stuck` once the header has reached the bar (always, when nothing scrolls above it).
// Until then the header is in the flow with no glass and the bar keeps its own. Nothing animates the swap.
const BAR_UNDER_PINNED = ':root:has(.gymos-pinned-header[data-stuck]) [data-top-bar]';
const PINNED_PHONE_CSS =
  '.gymos-pinned-header{position:sticky!important;top:calc(56px + env(safe-area-inset-top))}' +
  // The observed line sits the bar's height above the header, so it leaves the top as the header pins.
  '.gymos-pinned-sentinel{top:calc(-56px - env(safe-area-inset-top))!important}' +
  '.gymos-pinned-header:not([data-stuck]) .gymos-pinned-glass{display:none!important}' +
  '.gymos-pinned-header[data-stuck] .gymos-pinned-glass{top:calc(-56px - env(safe-area-inset-top))!important}' +
  `${BAR_UNDER_PINNED}{background-color:transparent!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;box-shadow:none!important;border-bottom-color:transparent!important}` +
  `${BAR_UNDER_PINNED}::after{display:none!important}`;

const travel = (sign: '' | '-') =>
  `translateX(calc(${sign}1 * var(--motion-distance-travel) * var(--gymos-vt-dir, 1)))`;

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
  // Content scrolls under the glass top bar: AppScreen's first row is the bar's height (56 + inset).
  '.gymos-top-spacer{flex-shrink:0;height:calc(56px + env(safe-area-inset-top))}',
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
    const exit = 'var(--motion-duration-fast) var(--motion-easing-exit) both';
    const enter = 'var(--motion-easing-standard) var(--motion-duration-fast) both';
    return (
      `::view-transition-old(.nav-${dir}){animation:${exit} gymos-vt-out,${exit} gymos-vt-${out}}` +
      `::view-transition-new(.nav-${dir}){animation:var(--motion-duration-base) ${enter} gymos-vt-in,var(--motion-duration-slow) ${enter} gymos-vt-${into}}`
    );
  }),
  '@media (prefers-reduced-motion:reduce){::view-transition-group(*){animation:none}' +
    '::view-transition-old(*){animation:var(--motion-duration-reducedFade) linear both gymos-vt-out}' +
    '::view-transition-new(*){animation:var(--motion-duration-reducedFade) linear both gymos-vt-in}}',
].join('\n');
