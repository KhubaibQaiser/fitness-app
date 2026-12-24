import {
  cssBezier,
  GD_BEZIER,
  GD_MS,
  GD_SIDE_CLEAR,
  GD_SIDE_START,
  gdFontFace,
  gdSideMoveCss,
  gdSpringCurve,
} from '@gymos/ui';

export const ACCOUNT_STYLE_HREF = 'gd-account';

const linear = (name: 'control' | 'layout') => `linear(${gdSpringCurve(name).points.join(',')})`;
const FALLBACK = cssBezier(GD_BEZIER.controlFallback);

/**
 * Web: the Account screen's stylesheet (docs/revamp/design/account/design.md 3 to 9), the approved prototype's
 * rules scoped under `.gd-account`, reading only the `--gd-*` tokens. Glass is the shared `gd-glass` recipe and
 * wells the shared `gd-well`; this file adds the column, the who block, the rows, the sign-out buttons and the
 * desktop column in the sidebar shell (shared 9.33).
 */
export const accountWebCss = (): string => {
  const T = '.gd-account';
  return (
    // Doubled so it outranks Tamagui's one-class atomic defaults (`position: relative`).
    `${T}${T}{--t-fade:${GD_MS.fade}ms;--t-move:${GD_MS.move}ms;--t-rel:${GD_MS.release}ms;--t-lay:492ms;` +
    `--sp-ui:${FALLBACK};--sp-lay:${FALLBACK};` +
    `--f-ui:${gdFontFace('ui', 400).fontFamily};--f-display:${gdFontFace('display', 650).fontFamily};` +
    `position:absolute;inset:0;overflow:hidden;color:var(--gd-ink);font:400 16px/24px var(--f-ui);}` +
    `@supports (transition-timing-function:linear(0,1)){${T}{--sp-ui:${linear('control')};--sp-lay:${linear('layout')};}}` +
    `${T} *{box-sizing:border-box;}` +
    // Focus rings (shared 12, Account 9.3): 2 px `focus`, 3 px inside; choice buttons and rows 2 px inside.
    `${T} [role=button]:focus-visible,${T} button:focus-visible,${T} a:focus-visible{outline:2px solid var(--gd-focus);outline-offset:-3px;}` +
    `${T} [role=group] [role=button]:focus-visible,${T} .lr:focus-visible,${T} .dzb:focus-visible{outline-offset:-2px;}` +
    `${T} [role=status] [role=button]:focus-visible{outline-color:var(--gd-on-lens);outline-offset:-4px;}` +
    // The column (3.1); it scrolls in the shared GdScreenScroll, never rounded (O314).
    `${T} .app{position:relative;z-index:1;width:100%;height:100%;max-width:520px;margin:0 auto;}` +
    `${T} .col{position:absolute;inset:0 16px;--edge-t:calc(env(safe-area-inset-top,0px) + 12px);--edge-l:max(16px,calc((100vw - 488px)/2));--edge-r:var(--edge-l);}` +
    `${T} .col [data-gd-scroll][data-gd-scroll]{margin-left:calc(-1*var(--edge-l));margin-right:calc(-1*var(--edge-r));}` +
    `${T} .col [data-gd-scroll][data-gd-scroll]>*{padding-top:var(--edge-t);padding-left:var(--edge-l);padding-right:var(--edge-r);}` +
    `${T} .head{display:flex;flex-direction:row;align-items:center;min-height:52px;padding:0 0 12px;}` +
    `${T} .h1{font:650 24px/28px var(--f-display);letter-spacing:-.02em;color:var(--gd-ink-sky);margin:0;}` +
    // The offline pill folds in under the head (5.2, state 7).
    `${T} .offl{display:grid;grid-template-rows:0fr;opacity:0;visibility:hidden;transition:grid-template-rows var(--t-lay) var(--sp-lay),opacity var(--t-move),visibility 0s var(--t-lay);}` +
    `${T} .offl>*{min-height:0;overflow:hidden;}` +
    `${T} .offl.on{grid-template-rows:1fr;opacity:1;visibility:visible;transition-delay:0s;}` +
    `${T} .offl-in{padding-bottom:12px;align-items:flex-start;}` +
    // The pane (5.3).
    `${T} .pane{border-radius:28px;padding:12px;display:grid;gap:8px;}` +
    `${T} .pane>*{min-width:0;}` +
    // Who is signed in (5.4, 5.5): the disc with the initials, the name and the email.
    `${T} .who{display:flex;flex-direction:row;align-items:center;gap:12px;padding:8px 12px 12px;}` +
    `${T} .who>.tx{flex-shrink:1;min-width:0;}` +
    `${T} .av{flex:none;width:56px;height:56px;border-radius:50%;display:grid;place-items:center;background:var(--gd-field);box-shadow:inset 0 0 0 1px var(--gd-edge);font:650 20px/1 var(--f-display);letter-spacing:.02em;color:var(--gd-ink);}` +
    `${T} .nm{display:block;margin:0;font:650 24px/28px var(--f-display);letter-spacing:-.02em;color:var(--gd-ink);overflow-wrap:anywhere;}` +
    `${T} .em{display:block;margin:0;font:400 14px/20px var(--f-ui);color:var(--gd-ink2);overflow-wrap:anywhere;}` +
    // The Units status word at the heading's right (5.10).
    `${T} .sv{margin-left:auto;font-weight:500;}` +
    // Read-only rows (5.11, 5.19).
    `${T} .kv{list-style:none;padding:0;margin:0;}` +
    `${T} .kv li{display:flex;flex-direction:row;align-items:center;justify-content:space-between;gap:16px;min-height:36px;padding:8px 0;font:400 14px/20px var(--f-ui);border-top:1px solid var(--gd-rule);}` +
    `${T} .kv li:first-child{border-top:0;}` +
    `${T} .kv .k{flex:none;color:var(--gd-ink2);}` +
    `${T} .kv .v{min-width:0;font-weight:500;text-align:right;overflow-wrap:anywhere;color:var(--gd-ink);}` +
    // A setting row and its choice (5.12): Account's own sizes on the section control.
    `${T} .pr{display:flex;flex-direction:row;align-items:center;justify-content:space-between;gap:12px;min-height:56px;padding:8px 0;border-top:1px solid var(--gd-rule);}` +
    `${T} .wh+.pr{border-top:0;}` +
    `${T} .pr>.tx{flex-shrink:1;min-width:0;}` +
    `${T} .pr b,${T} .lr b{display:block;font:500 16px/20px var(--f-ui);color:var(--gd-ink);}` +
    `${T} .pr small,${T} .lr small{display:block;font:400 12px/16px var(--f-ui);color:var(--gd-ink2);}` +
    `${T} .ch{flex:none;transition:opacity var(--t-move);}` +
    `${T} .ch [role=button]{min-width:44px;}` +
    `${T} .ch.off{opacity:.4;pointer-events:none;}` +
    // The error line under a row (5.13, 7.3): it opens its own room on the layout spring.
    `${T} .msg{display:grid;grid-template-rows:0fr;opacity:0;transition:grid-template-rows var(--t-lay) var(--sp-lay),opacity var(--t-move);}` +
    `${T} .msg>*{min-height:0;overflow:hidden;}` +
    `${T} .msg.on{grid-template-rows:1fr;opacity:1;}` +
    `${T} .err{display:flex;flex-direction:row;gap:6px;padding:0 0 10px;font:500 14px/20px var(--f-ui);color:var(--gd-flag);}` +
    `${T} .err .ic{margin-top:2px;flex:none;}` +
    // In the sign-out-all sheet the line sits 12 under the hint (5.18).
    `${T} .serr .err{padding:12px 0 0;}` +
    // A row that goes somewhere (shared 9.32).
    `${T} .lr{display:flex;flex-direction:row;align-items:center;gap:12px;min-height:52px;padding:6px 8px;margin:0 -8px;width:calc(100% + 16px);border:0;border-radius:12px;background:none;text-align:start;color:var(--gd-ink);cursor:pointer;font:400 16px/24px var(--f-ui);text-decoration:none;}` +
    `${T} .lr .tx{flex:1;min-width:0;}` +
    `${T} .lr>svg{color:var(--gd-ink2);flex:none;}` +
    `@media (hover:hover){${T} .lr:hover{background:var(--gd-hover);}}` +
    // "Sign out", the page quiet button (5.16, shared 9.27); then, apart, "Sign out of all devices".
    `${T} .qb{display:flex;flex-direction:row;align-items:center;justify-content:center;gap:8px;width:100%;height:46px;margin-top:4px;border:0;border-radius:14px;font:500 15px/20px var(--f-ui);color:var(--gd-ink);background:var(--gd-field);box-shadow:inset 0 0 0 1px var(--gd-rule);cursor:pointer;transition:transform var(--t-rel) var(--sp-ui),opacity var(--t-move);}` +
    `${T} .lr+.qb{margin-top:8px;}` +
    `${T} .qb[aria-busy=true]{opacity:.8;}` +
    `${T} .dz{margin-top:12px;padding-top:4px;border-top:1px solid var(--gd-rule);}` +
    `${T} .dzb{position:relative;display:block;width:100%;min-height:44px;border:0;border-radius:12px;background:none;font:500 15px/20px var(--f-ui);color:var(--gd-flag);cursor:pointer;transition:transform var(--t-rel) var(--sp-ui);}` +
    `${T} .dz small{display:block;text-align:center;font:400 12px/16px var(--f-ui);color:var(--gd-ink2);padding-bottom:2px;}` +
    `${T} .pwm{display:block;padding:4px 16px 0;overflow:hidden;font:400 12px/16px var(--f-ui);color:var(--gd-ink2);}` +
    `${T} .pwm:empty{display:none;}` +
    `${T} .pwm.bad{display:flex;flex-direction:row;gap:6px;font:500 14px/20px var(--f-ui);color:var(--gd-flag);}` +
    `${T} .pwm .ic{flex:none;height:16px;margin-top:2px;}` +
    `${T} .pwn{display:none;}${T} .pwn.on{display:flex;}${T} .pwn-in{overflow:hidden;}` +
    `${T} .pwb{display:flex;flex-direction:column;gap:8px;margin-top:auto;padding-top:8px;}` +
    `${T} .pws{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);}` +
    `${T} .gd-auth-go [role=button]:focus-visible{outline-color:var(--gd-on-lens);outline-offset:-4px;}` +
    // About and privacy (5.19).
    `${T} .about p{display:block;margin:0;font:400 14px/20px var(--f-ui);padding:8px 0 4px;border-top:1px solid var(--gd-rule);text-wrap:pretty;color:var(--gd-ink);}` +
    `${T} .about p+p{border:0;padding-top:0;font-size:12px;line-height:16px;color:var(--gd-ink2);}` +
    // The shared press (9.2): .96 in 80 ms, back on the control spring; reduced motion dims to .8 (7.9).
    `${T} .lr,${T} .qb,${T} .dzb{-webkit-user-select:none;user-select:none;}` +
    `${T} .lr{transition:transform var(--t-rel) var(--sp-ui),background-color var(--t-fade) linear;}` +
    `${T} .lr:active,${T} .qb:active,${T} .dzb:active{transform:scale(.96);transition-duration:80ms;transition-timing-function:ease-out;}` +
    `${T}.rm .lr:active,${T}.rm .qb:active,${T}.rm .dzb:active{transform:none;opacity:.8;}` +
    // The in-flow note (state 3, shared 9.27): `32px 16px 24px`, its title and line in `ink`.
    `${T} .note{padding-top:8px;}${T} .note [role=status]{padding-left:16px!important;padding-right:16px!important;}` +
    // Loading (state 1): the name, the email and each Profile value breathe in their own boxes (shared 9.8).
    `@keyframes gd-account-breathe{to{opacity:.35}}` +
    `${T} .sk{display:inline-block;vertical-align:middle;border-radius:8px;background:var(--gd-field);animation:gd-account-breathe 1.3s ease-in-out infinite alternate;}` +
    `${T} .nm .sk{width:168px;height:20px;}${T} .em .sk{width:132px;height:12px;}${T} .kv .sk{width:96px;height:14px;}` +
    // Phone widths (3.5): under 375 a row stacks and its buttons share the width; under 360 they are 12 px.
    `@media (max-width:374px){${T} .pr{flex-direction:column;align-items:stretch;gap:8px;padding:10px 0 12px;}}` +
    // Desktop: the column in the sidebar shell (shared 9.33), the doc's 680 column and sizes inside it (3.2).
    `@media (min-width:1024px){` +
    `${T} .gd-veil{background:linear-gradient(90deg,var(--gd-veil) 0,var(--gd-veil) calc(${GD_SIDE_START} + 40px + min(680px,100vw - ${GD_SIDE_CLEAR})),transparent calc(${GD_SIDE_START} + 320px + min(680px,100vw - ${GD_SIDE_CLEAR})));}` +
    `${T} .app{max-width:none;}` +
    `${T} .col{inset:0 auto 0 ${GD_SIDE_START};width:min(680px,calc(100% - ${GD_SIDE_CLEAR}));--edge-t:24px;--edge-l:${GD_SIDE_START};--edge-r:calc(100vw - ${GD_SIDE_START} - min(680px,100vw - ${GD_SIDE_CLEAR}));}${gdSideMoveCss(`${T} .col`)}` +
    `${T} .head{align-items:flex-start;min-height:76px;padding:0;}` +
    `${T} .h1{font-size:48px;line-height:52px;letter-spacing:-.03em;white-space:nowrap;}` +
    `${T} .offl-in{padding:0 0 8px;}` +
    `${T} .pane{margin-top:12px;}` +
    `${T} .who{padding:12px 20px 16px;}` +
    `}` +
    // Reduced motion (7.9, shared 10.6): fades and cuts only, nothing left hidden.
    `${T}.rm *,${T}.rm *::before,${T}.rm *::after{transition-property:opacity,background-color,color,visibility!important;transition-duration:120ms!important;transition-delay:0s!important;animation:none!important;}`
  );
};
