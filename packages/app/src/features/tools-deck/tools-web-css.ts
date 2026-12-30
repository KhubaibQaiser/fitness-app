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
import { gdEdgeScrollWebCss } from '../../glass-deck/gd-screen-scroll/gd-screen-scroll-web-css';
import { TOOLS_PANE_RADIUS } from './tools-pane';

export const TOOLS_STYLE_HREF = 'gd-tools';

const linear = (name: 'control' | 'layout') => `linear(${gdSpringCurve(name).points.join(',')})`;
const FALLBACK = cssBezier(GD_BEZIER.controlFallback);

/**
 * Web: the Tools screen's stylesheet (docs/revamp/design/tools/design.md 3 to 9, shared 9.34 to 9.42), the
 * approved prototype's rules scoped under `.gd-tools` and reading only the `--gd-*` tokens (`web-vars.ts`).
 * Glass is the shared `gd-glass` recipe; this file adds the layout and the parts Tools introduced. The
 * springs are the app's `linear()` curves, with the doc's bezier where a browser lacks `linear()`.
 */
export const toolsWebCss = (): string => {
  const T = '.gd-tools';
  return (
    // Doubled so it outranks Tamagui's one-class atomic defaults (`position: relative`).
    `${T}${T}{--t-fade:${GD_MS.fade}ms;--t-move:${GD_MS.move}ms;--t-ui:${GD_MS.ui}ms;--t-rel:${GD_MS.release}ms;--t-lay:492ms;` +
    `--sp-ui:${FALLBACK};--sp-lay:${FALLBACK};--out:${cssBezier(GD_BEZIER.out)};` +
    `--f-ui:${gdFontFace('ui', 400).fontFamily};--f-display:${gdFontFace('display', 650).fontFamily};` +
    `--wellbox:inset 0 2px 4px -1px var(--gd-well-sh),inset 0 -1px 0 var(--gd-well-lo),0 1px 0 var(--gd-well-lip);` +
    `position:absolute;inset:0;overflow:hidden;color:var(--gd-ink);font:400 16px/24px var(--f-ui);}` +
    `@supports (transition-timing-function:linear(0,1)){${T}{--sp-ui:${linear('control')};--sp-lay:${linear('layout')};}}` +
    `${T} *{box-sizing:border-box;}` +
    `${T} .sr{position:absolute;width:1px;height:1px;margin:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap;}` +
    // Focus rings (shared 12): 2 px `focus` 3 px inside; buttons in a group and rows 2 px inside.
    `${T} [role=button]:focus-visible,${T} button:focus-visible,${T} a:focus-visible{outline:2px solid var(--gd-focus);outline-offset:-3px;}` +
    `${T} [role=group] [role=button]:focus-visible,${T} .ah:focus-visible,${T} .lr:focus-visible{outline-offset:-2px;}` +
    `${T} [role=status] [role=button]:focus-visible{outline-color:var(--gd-on-lens);outline-offset:-4px;}` +
    // The filter plate and the help button: far glass with no edge or shadow (5.2, 9.41: `--sh: none`).
    `${T} .plate .gd-glass,${T} .hb .gd-glass{box-shadow:none;}` +
    `${T} .hb{color:var(--gd-ink);}` +
    // The veil (3.6): the whole phone; on desktop it ends 40 px past the content and fades over 280.
    `@media (min-width:1024px){${T} .gd-veil{background:linear-gradient(90deg,var(--gd-veil) 0,var(--gd-veil) calc(${GD_SIDE_START} + 40px + min(960px,100vw - ${GD_SIDE_CLEAR})),transparent calc(${GD_SIDE_START} + 320px + min(960px,100vw - ${GD_SIDE_CLEAR})));}}` +
    // The column (3.1, 3.2); it scrolls in the shared GdScreenScroll.
    `${T} .app{position:relative;z-index:1;width:100%;height:100%;max-width:520px;margin:0 auto;}` +
    `${T} .col{position:absolute;inset:calc(env(safe-area-inset-top,0px) + 12px) 16px 0;--edge-t:0px;--edge-l:max(16px,calc((100vw - 488px)/2));--edge-r:var(--edge-l);}` +
    gdEdgeScrollWebCss(`${T} .col`) +
    // The head starts 2 px down so the help button's −2 px overhang stays inside the scroller (owner, 2026-12-11).
    `${T} .head{display:flex;flex-direction:row;align-items:center;min-height:54px;padding:2px 0 12px;}` +
    `${T} .h1{font:650 24px/28px var(--f-display);letter-spacing:-.02em;color:var(--gd-ink-sky);margin:0;}` +
    `${T} .date{display:none;}` +
    `${T} .hb{flex:none;margin:-2px 0 -2px auto;}` +
    // The offline pill folds in under the head (state 4).
    `${T} .offl{display:grid;grid-template-rows:0fr;opacity:0;visibility:hidden;transition:grid-template-rows var(--t-lay) var(--sp-lay),opacity var(--t-move),visibility 0s var(--t-lay);}` +
    `${T} .offl>*{min-height:0;overflow:hidden;}` +
    `${T} .offl.on{grid-template-rows:1fr;opacity:1;visibility:visible;transition-delay:0s;}` +
    `${T} .offl-in{padding-bottom:12px;align-items:flex-start;}` +
    // The deck (3.1): the plate, the results pane, the inputs pane.
    `${T} .deck{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;}` +
    `${T} .deck>*{min-width:0;}` +
    // Panes and wells (5.4; shared 4, 9.27).
    `${T} .pane{border-radius:${TOOLS_PANE_RADIUS}px;padding:12px;display:grid;gap:8px;}` +
    `${T} .pane>*{min-width:0;}` +
    // The results pane that pins (9.34).
    `${T} .res{position:sticky;top:var(--edge-t);z-index:6;}` +
    `${T} .res-in{border-radius:${TOOLS_PANE_RADIUS}px;padding:12px 8px 12px 20px;transition:box-shadow var(--t-move);}` +
    `${T} .res.stuck .res-in{--gd-shadow-now:0 1px 0 var(--gd-edge),0 16px 24px -20px var(--gd-lift-sh);}` +
    `${T} .rbk{position:absolute;inset:1px;border-radius:inherit;background:var(--gd-bar);opacity:0;transition:opacity var(--t-move);pointer-events:none;}` +
    `${T} .res-in>:not(.rbk){position:relative;}` +
    `${T} .res.stuck .rbk{opacity:1;}` +
    `${T} .top{display:flex;flex-direction:row;align-items:center;gap:4px;}` +
    `${T} .hero{flex:1;min-width:0;display:flex;flex-direction:row;align-items:center;gap:12px;min-height:72px;}` +
    `${T} .hm{flex:1;min-width:0;}` +
    `${T} .hl{display:flex;flex-direction:row;align-items:center;gap:6px;font:500 12px/16px var(--f-ui);color:var(--gd-ink2);}` +
    `${T} .hn{display:block;font:650 28px/32px var(--f-display);letter-spacing:-.02em;overflow-wrap:anywhere;color:var(--gd-ink);}` +
    `${T} .hn .u{font:500 14px/20px var(--f-ui);letter-spacing:0;color:var(--gd-ink2);white-space:nowrap;}` +
    `${T} .hsb{display:flex;flex-direction:row;gap:6px;min-height:20px;font:400 14px/20px var(--f-ui);color:var(--gd-ink2);text-wrap:pretty;}` +
    `${T} .hsb.c{font-weight:500;}` +
    `${T} .hsb .ic{margin-top:2px;flex:none;}` +
    `${T} .pop{animation:gd-tools-pop var(--t-rel) var(--sp-ui);}` +
    `@keyframes gd-tools-pop{35%{transform:scale(1.16)}}` +
    `${T} .side{flex:none;display:grid;gap:4px;margin:0;transition:opacity var(--t-move);}` +
    `${T} .side>*{display:flex;flex-direction:row;gap:8px;justify-content:flex-end;align-items:baseline;}` +
    `${T} .side dt{font:500 12px/16px var(--f-ui);color:var(--gd-ink2);}` +
    `${T} .side dd{margin:0;font:650 14px/20px var(--f-ui);color:var(--gd-ink);}` +
    `${T} .more{flex:none;}` +
    `${T} .turn{transition:transform var(--t-ui) var(--sp-ui);}` +
    `${T} .res.open .more .turn{transform:rotate(180deg);}` +
    `${T} .fold{display:grid;grid-template-rows:0fr;opacity:0;visibility:hidden;padding-right:12px;transition:grid-template-rows var(--t-lay) var(--sp-lay),opacity var(--t-move),visibility 0s var(--t-lay);}` +
    `${T} .fold>*{min-height:0;overflow:hidden;}` +
    `${T} .res.open .fold{grid-template-rows:1fr;opacity:1;visibility:visible;transition-delay:0s;}` +
    `${T} .kv{list-style:none;padding:0;margin:8px 0 0;border-top:1px solid var(--gd-rule);}` +
    `${T} .kv li{display:flex;flex-direction:row;align-items:center;justify-content:space-between;gap:16px;min-height:36px;padding:8px 0;font:400 14px/20px var(--f-ui);border-top:1px solid var(--gd-rule);}` +
    `${T} .kv li:first-child{border-top:0;}` +
    `${T} .kv .k{flex:1 1 auto;min-width:0;color:var(--gd-ink2);}` +
    `${T} .kv .v{flex:none;white-space:nowrap;font-weight:500;color:var(--gd-ink);}` +
    `${T} .kv small{display:block;font-size:12px;line-height:16px;}` +
    `${T} .kv li.cur .k,${T} .kv li.cur .v{color:var(--gd-ink);font-weight:650;}` +
    `${T} .hlp{display:block;margin-top:8px;font:400 12px/16px var(--f-ui);color:var(--gd-ink2);text-wrap:pretty;}` +
    `${T} .fold .hlp{padding-bottom:2px;}` +
    // Three figures and the macro bar (9.39).
    `${T} .tri{flex:1;min-width:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px 8px;}` +
    `${T} .tri .hn{font-size:24px;line-height:28px;}` +
    `${T} .tri.long{grid-template-columns:minmax(0,1fr);}` +
    `${T} .tri.long>.fig{display:flex;flex-direction:row;flex-wrap:wrap;align-items:baseline;gap:0 8px;}` +
    `${T} .tri.long .hn{margin-left:auto;}` +
    `${T} .tri.long .hsb{order:-1;flex:1;}` +
    `${T} .tri.long .hl{order:-2;}` +
    `${T} .sw{width:8px;height:8px;border-radius:50%;background:var(--gd-lens);}` +
    `${T} .s2{opacity:.55;}${T} .s3{opacity:.28;}` +
    `${T} .mbar{grid-column:1/-1;display:flex;flex-direction:row;gap:2px;height:8px;margin-top:6px;}` +
    `${T} .mbar>*{min-width:4px;border-radius:4px;background:var(--gd-lens);transition:flex-grow var(--t-lay) var(--sp-lay);}` +
    // The BMI band scale (9.38).
    `${T} .scale{position:relative;height:38px;margin-top:6px;}` +
    `${T} .scale .bd{position:absolute;top:8px;height:6px;border-radius:3px;opacity:var(--gd-need-a);}` +
    `${T} .scale .mk{position:absolute;top:2px;width:18px;height:18px;margin-left:-9px;border-radius:50%;background:var(--gd-lens);box-shadow:0 0 0 4px color-mix(in srgb,var(--gd-lens) 16%,transparent),0 4px 10px -4px rgba(0,0,0,.45);transition:left var(--t-ui) var(--sp-ui),right var(--t-ui) var(--sp-ui),inset-inline-start var(--t-ui) var(--sp-ui),opacity var(--t-move);}` +
    `${T} .scale .mk.no{opacity:0;}` +
    `${T} .scale .tk{position:absolute;top:22px;transform:translateX(-50%);font:400 12px/16px var(--f-ui);color:var(--gd-ink2);}` +
    // Fields, setting rows, the units line (5.5).
    `${T} .fg{display:flex;flex-direction:row;flex-wrap:wrap;gap:8px;}` +
    `${T} .fg>.f{flex:1 1 92px;min-width:0;}` +
    `${T} .fg.n4>.f{flex-basis:40%;}${T} .fg.n4>.ht{flex-basis:100%;}` +
    `${T} .msg{display:grid;grid-template-rows:0fr;opacity:0;transition:grid-template-rows var(--t-lay) var(--sp-lay),opacity var(--t-move);}` +
    `${T} .msg>*{min-height:0;overflow:hidden;}` +
    `${T} .msg.on{grid-template-rows:1fr;opacity:1;}` +
    `${T} .msg-in{display:flex;flex-direction:row;gap:6px;padding:4px 16px 0;font:500 14px/20px var(--f-ui);color:var(--gd-flag);}` +
    `${T} .msg-in .ic{margin-top:2px;flex:none;}` +
    `${T} .pr{display:flex;flex-direction:row;align-items:center;justify-content:space-between;gap:12px;min-height:56px;padding:8px 0;margin-top:8px;}` +
    `${T} .pr .nm{font:500 16px/20px var(--f-ui);color:var(--gd-ink);}` +
    `${T} .units{display:block;margin-top:8px;font:400 12px/16px var(--f-ui);color:var(--gd-ink2);text-wrap:pretty;}` +
    `${T} .lnk{display:inline;font:inherit;font-weight:650;color:var(--gd-ink);text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:4px;border-radius:6px;position:relative;cursor:pointer;}` +
    `${T} .lnk::after{content:"";position:absolute;inset:-14px -8px;}` +
    // Round and row buttons take the shared press (9.2): .96 in 80 ms, back on the control spring.
    `${T} .tb,${T} .lr{transition:transform var(--t-rel) var(--sp-ui),background-color var(--t-fade) linear;-webkit-user-select:none;user-select:none;}` +
    `${T} .tb:active,${T} .lr:active{transform:scale(.96);transition-duration:80ms;transition-timing-function:ease-out;}` +
    `${T} .tb{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;border:0;padding:0;background:none;color:var(--gd-ink2);cursor:pointer;}` +
    `${T} .turn{display:flex;flex-direction:row;}` +
    // The guides panel (5.11): group headings, the link rows (9.32) with a rule line over the first.
    `${T} .gh{margin:12px 0 4px;font:500 12px/16px var(--f-ui);color:var(--gd-ink2);}` +
    // The file's header margin (8) collapses into the first heading's (12): 4 more here.
    `${T} .gh:first-child{margin-top:4px;}` +
    `${T} .lr{display:flex;flex-direction:row;align-items:center;gap:12px;min-height:52px;padding:6px 8px;margin:0 -8px;width:calc(100% + 16px);border:0;border-radius:12px;background:none;text-align:start;color:var(--gd-ink);cursor:pointer;font:400 16px/24px var(--f-ui);position:relative;}` +
    `${T} .lr .tx{flex:1;min-width:0;}` +
    `${T} .lr b{display:block;font:500 16px/20px var(--f-ui);}` +
    `${T} .lr small{display:block;font:400 12px/16px var(--f-ui);color:var(--gd-ink2);}` +
    `${T} .lr>svg{color:var(--gd-ink2);flex:none;}` +
    `${T} .lr.rl::before{content:"";position:absolute;left:8px;right:8px;top:0;border-top:1px solid var(--gd-rule);}` +
    `@media (hover:hover){${T} .lr:hover{background:var(--gd-hover);}}` +
    `${T}.rm .tb:active,${T}.rm .lr:active{transform:none;opacity:.8;}` +
    // The in-flow empty note (state 3).
    // The in-flow note (shared 9.27): `32px 16px 24px` in all, where the centred note pads 24 round.
    `${T} .note{padding-top:8px;}${T} .note [role=status]{padding-left:16px!important;padding-right:16px!important;}` +
    // Loading (state 1): every block breathes in its own box (shared 9.8), so nothing moves when the numbers arrive.
    `@keyframes gd-tools-breathe{to{opacity:.35}}` +
    `${T} .loading .sk,${T} .loading .gd-well :is(.vl,.ends,.hlp,.ch,.gd-sl){color:transparent!important;border-radius:8px;background:var(--gd-field);box-shadow:none;animation:gd-tools-breathe 1.3s ease-in-out infinite alternate;}` +
    `${T} .loading .sk>*,${T} .loading .gd-well :is(.vl,.ends,.hlp,.ch,.gd-sl)>*{visibility:hidden;}` +
    `${T} .loading .f.sk{border-radius:16px;}` +
    `${T} .loading .ch.sk,${T} .loading .gd-well .ch{border-radius:17px;}` +
    `${T} .loading .plate,${T} .loading .res,${T} .loading .inp{pointer-events:none;}` +
    `${T} .loading .plate{opacity:.4;}` +
    `${T} .loading .more{opacity:0;}` +
    // Phone widths (3.5).
    `@media (max-width:1023px){${T} .res.open .side{opacity:0;}}` +
    `@media (max-width:374px){${T} .pr{flex-direction:column;align-items:stretch;gap:8px;padding:10px 0 12px;}}` +
    `@media (max-width:359px){${T} .res-in{padding-left:16px;}${T} .side{display:none;}${T} .hn{font-size:24px;line-height:28px;}${T} .tri .hn{font-size:20px;line-height:24px;}}` +
    // Desktop: the sidebar shell (3.2, 3.3).
    `@media (min-width:1024px){` +
    `${T} .app{max-width:none;}` +
    `${T} .col{inset:0 16px 0 ${GD_SIDE_START};--edge-t:24px;--edge-l:${GD_SIDE_START};--edge-r:16px;}${gdSideMoveCss(`${T} .col`)}` +
    `${T} .head{display:grid;grid-template-columns:auto auto 1fr;align-items:center;align-content:start;column-gap:12px;padding:0;min-height:76px;}` +
    `${T} .h1{font-size:48px;line-height:52px;letter-spacing:-.03em;}` +
    `${T} .date{display:block;grid-column:1/-1;grid-row:2;font:400 16px/24px var(--f-ui);color:var(--gd-ink-sky);white-space:nowrap;}` +
    `${T} .hb{grid-row:1;grid-column:2;margin:4px 0 0;}` +
    `${T} .offl-in{padding:8px 0 0;}` +
    `${T} .deck{margin-top:16px;max-width:960px;grid-template-columns:minmax(0,1fr) 360px;grid-template-areas:"pl pl" "in rs";gap:12px 16px;align-items:start;}` +
    `${T} .plate{grid-area:pl;justify-self:start;}` +
    `${T} .res{grid-area:rs;}${T} .res-in{padding:24px;}` +
    `${T} .inp{grid-area:in;}` +
    `${T} .hero{display:block;min-height:0;}` +
    `${T} .hn{font-size:40px;line-height:44px;}` +
    `${T} .tri .hn{font-size:28px;line-height:32px;}` +
    `${T} .hsb{margin-top:4px;}` +
    `${T} .side,${T} .more{display:none;}` +
    `${T} .fold{grid-template-rows:1fr;opacity:1;visibility:visible;padding-right:0;}` +
    `${T} .kv{margin-top:16px;}` +
    `${T} .scale{margin-top:12px;}` +
    `${T} .fg.n4>.f{flex-basis:20%;}${T} .fg.n4>.ht{flex:2 1 calc(40% + 8px);}` +
    `}` +
    `@media (min-width:1024px) and (max-width:1279px){${T} .deck{grid-template-columns:minmax(0,1fr) 320px;}}` +
    // Reduced motion (7.8, shared 10.6): fades and cuts only, nothing left hidden.
    `${T}.rm *,${T}.rm *::before,${T}.rm *::after{transition-property:opacity,background-color,color,visibility!important;transition-duration:120ms!important;transition-delay:0s!important;animation:none!important;}`
  );
};
