import { cssBezier, GD_BEZIER, GD_MS, gdVar } from '@gymos/ui';
import { AUTH } from './auth-spec';
import { rememberEmailCss } from './remember-email/remember-email-css';

export const AUTH_STYLE_HREF = 'gd-auth';

// The default ring: 2 px `focus` at -3 px, inside the control's own radius (5.6, shared 12). On the primary it is
// drawn in `on-lens` at -4 px (shared 9.2). Variables switch on `html.t_dark`, so no rule keys on a mode.
const focus = () =>
  `.gd-auth [role=button]:focus-visible{outline:2px solid ${gdVar('focus')};outline-offset:-3px;}` +
  `.gd-auth .gd-auth-go [role=button]:focus-visible{outline-color:${gdVar('onLens')};outline-offset:-4px;}`;

/**
 * Web: the few rules auth needs that a style prop cannot write. The top veil's phone height, so the brand
 * sits in its full-strength part, `(safe-top + atop + 64px) / .46` (3.6), easing over 390 ms; desktop keeps
 * the shared 320 px. The fade of a link's icon. And the focus ring of auth's buttons and links.
 */
export const authWebCss = (): string =>
  `.gd-auth .gd-vig{height:calc((env(safe-area-inset-top,0px) + clamp(${AUTH.atop.min}px,${AUTH.atop.share * 100}dvh,${AUTH.atop.max}px) + 64px)/.46);` +
  `transition:height ${GD_MS.ui}ms ${cssBezier(GD_BEZIER.out)};}` +
  `@media (min-width:1024px){.gd-auth .gd-vig{height:320px;}}` +
  `@media (prefers-reduced-motion:reduce){.gd-auth .gd-vig{transition:none;}}` +
  // A link's icon fades to its hover colour with the words, over the same 140 ms `linear` (5.6).
  `.gd-auth-ico svg,.gd-auth-ico svg *{transition:stroke ${AUTH.link.hoverMs}ms linear;}` +
  `@media (prefers-reduced-motion:reduce){.gd-auth-ico svg,.gd-auth-ico svg *{transition:none;}}` +
  rememberEmailCss() +
  focus();
