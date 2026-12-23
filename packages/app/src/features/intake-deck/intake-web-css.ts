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

export const INTAKE_STYLE_HREF = 'gd-intake';
const ASK_OUT_MS = 180;

const linear = (name: 'control' | 'layout') => `linear(${gdSpringCurve(name).points.join(',')})`;
const FALLBACK = cssBezier(GD_BEZIER.controlFallback);
const OUT = cssBezier(GD_BEZIER.out);
const IN = 'cubic-bezier(.5,0,.9,.4)';
const EDGE = 'inset 0 0 0 1px color-mix(in srgb,var(--gd-flag) 62%,transparent)';

/**
 * Web: the intake's stylesheet (docs/revamp/design/intake/design.md 3 to 7), the approved file's rules scoped under
 * `.gd-intake`, reading only the `--gd-*` tokens. Glass, the field well, the accordion, the Goal part, the slider,
 * the sheet and the buttons are the shared parts with their own stylesheets; this file adds the layout and the
 * parts the intake introduced. Reduced motion (shared 10.6) is set on the root with `.rm`, from `useReducedMotion`.
 */
export const intakeWebCss = (): string => {
  const T = '.gd-intake';
  return (
    `${T}${T}{--t-fade:${GD_MS.fade}ms;--t-move:${GD_MS.move}ms;--t-ui:${GD_MS.ui}ms;--t-rel:${GD_MS.release}ms;--t-lay:492ms;` +
    `--sp-ui:${FALLBACK};--sp-lay:${FALLBACK};--out:${OUT};` +
    `--f-ui:${gdFontFace('ui', 400).fontFamily};--f-display:${gdFontFace('display', 650).fontFamily};` +
    `--wellbox:inset 0 2px 4px -1px var(--gd-well-sh),inset 0 -1px 0 var(--gd-well-lo),0 1px 0 var(--gd-well-lip);` +
    `--safe-t:env(safe-area-inset-top,0px);--safe-b:env(safe-area-inset-bottom,0px);` +
    `position:absolute;inset:0;overflow:hidden;color:var(--gd-ink);font:400 16px/24px var(--f-ui);}` +
    `@supports (transition-timing-function:linear(0,1)){${T}{--sp-ui:${linear('control')};--sp-lay:${linear('layout')};}}` +
    `${T} *{box-sizing:border-box;}` +
    `${T} button{font:inherit;color:inherit;border:0;background:none;cursor:pointer;padding:0;touch-action:manipulation;}` +
    `${T} .sr{position:absolute;width:1px;height:1px;margin:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap;}` +
    `${T} button:focus-visible,${T} textarea:focus-visible{outline:2px solid var(--gd-focus);outline-offset:-3px;}` +
    `${T} [data-press]{transition:transform var(--t-rel) var(--sp-ui),opacity var(--t-move);-webkit-user-select:none;user-select:none;}` +
    `${T} [data-press]:active{transition-duration:80ms;transition-timing-function:ease-out;transform:scale(.96);}` +
    `${T} .i{display:block;flex:none;}` +
    // The column (3.1); it scrolls in the shared GdScreenScroll, `wide` into the 16 px gutters (shared 9.43).
    `${T} .app{position:relative;z-index:1;width:100%;height:100%;max-width:520px;margin:0 auto;}` +
    `${T} .col{position:absolute;inset:calc(var(--safe-t) + 12px) 16px 0;}` +
    // The head (5.1): Close, the title, the save state.
    `${T} .head{display:flex;flex-direction:row;align-items:center;gap:8px;min-height:52px;margin:0;}` +
    `${T} .h1{flex:1;min-width:0;margin:0;font:650 24px/28px var(--f-display);letter-spacing:-.02em;color:var(--gd-ink-sky);}` +
    `${T} .hb{flex:none;color:var(--gd-ink);}${T} .hb .gd-glass{box-shadow:none;}` +
    `${T} .savec{display:flex;align-items:center;gap:6px;min-height:44px;margin:0;font:500 13px/20px var(--f-ui);color:var(--gd-ink-sky);white-space:nowrap;}` +
    // Empty it takes no room, and stays exposed so its first words are read (ARIA22, as `.ban`).
    `${T} .savec:empty{position:absolute;}` +
    `${T} .savec.bad{color:var(--gd-flag);}` +
    `${T} .savec button{min-height:44px;min-width:44px;padding:0 4px;font-weight:650;text-decoration:underline;text-underline-offset:4px;text-decoration-thickness:1px;}` +
    `${T} .savec .dot{width:6px;height:6px;border-radius:50%;background:currentColor;animation:gd-intake-breathe .6s ease-in-out infinite alternate;}` +
    // The line under the title (5.3).
    `${T} .who{display:flex;align-items:center;min-height:24px;margin:0 0 12px;font:400 14px/20px var(--f-ui);color:var(--gd-ink-sky);}` +
    // The resumed note (5.15), the offline pill's look and opening (shared 9.29).
    `${T} .rsm{display:grid;grid-template-rows:0fr;font:400 16px/24px var(--f-ui);}` +
    `${T} .rsm.on{grid-template-rows:1fr;animation:gd-intake-open var(--t-lay) var(--sp-lay),gd-intake-in var(--t-move);}` +
    `${T} .rsm>span{display:block;min-height:0;overflow:hidden;}` +
    `${T} .rsmp{display:inline-flex;align-items:center;gap:6px;margin:0 0 12px;padding:2px 12px 2px 8px;border-radius:10px;background:var(--gd-field);box-shadow:inset 0 0 0 1px var(--gd-edge);font:400 13px/20px var(--f-ui);color:var(--gd-ink2);}` +
    `@keyframes gd-intake-open{from{grid-template-rows:0fr}}@keyframes gd-intake-in{from{opacity:0}}` +
    // The choices and the step control are the shared section control (O463); the wrapper carries a choice's
    // fine `flag` edge when it is required and left empty (5.6).
    `${T} .chw{display:block;border-radius:17px;transition:box-shadow var(--t-move);}` +
    `${T} .chw.bad{box-shadow:${EDGE};}` +
    `${T} .gd-well .hrow .chw.hu{flex:none;width:94px;margin:0 0 2px;}` +
    `${T} .steps{display:none;}` +
    // The deck (3.1, 3.2): a flex column with the form and the bar as its own items under 1024; never a grid row.
    `${T} .deck{display:flex;flex-direction:column;gap:12px;}` +
    `${T} .lc{display:contents;}` +
    `${T} .deck>*,${T} .lc>*{min-width:0;}` +
    `${T} .main input,${T} .main textarea,${T} .adh button,${T} .ah{scroll-margin:24px 0 100px;}` +
    // The entrance (7.1): the working, the form pane and the bar rise from 12 px on the layout spring, 40 ms apart.
    `@keyframes gd-intake-rise{from{opacity:0;transform:translateY(12px)}}` +
    `${T} .rise .res,${T} .rise .main,${T} .rise .bar{animation:gd-intake-rise var(--t-lay) var(--sp-lay) backwards;}` +
    `${T} .rise .main{animation-delay:40ms;}${T} .rise .bar{animation-delay:80ms;}` +
    // The working (5.5): Tools' results pane, pinned and folded on the phone.
    `${T} .res{position:sticky;top:0;z-index:6;display:block;}${T} .res.open{position:relative;}` +
    `${T} .res-in{border-radius:28px;padding:12px 8px 12px 20px;}` +
    `${T} .res-in>*{position:relative;}` +
    `${T} .bk{position:absolute!important;inset:1px;border-radius:inherit;background:var(--gd-bar);opacity:0;transition:opacity var(--t-move);pointer-events:none;}` +
    `${T} .res.stuck .bk{opacity:1;}` +
    `${T} .top{display:flex;flex-direction:row;align-items:center;gap:4px;}` +
    `${T} .hero{flex:1;min-width:0;display:flex;align-items:center;gap:12px;min-height:56px;}` +
    `${T} .hm{flex:1;min-width:0;display:block;}` +
    `${T} .hl{display:block;font:500 12px/16px var(--f-ui);color:var(--gd-ink2);}` +
    `${T} .hn{display:block;font:650 28px/32px var(--f-display);letter-spacing:-.02em;color:var(--gd-ink);}` +
    `${T} .hn small{font:500 14px/20px var(--f-ui);letter-spacing:0;color:var(--gd-ink2);white-space:nowrap;}` +
    `${T} .hsb{display:block;min-height:20px;font:400 14px/20px var(--f-ui);color:var(--gd-ink2);text-wrap:pretty;}` +
    `${T} .more{flex:none;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;color:var(--gd-ink2);}` +
    `${T} .turn{display:flex;transition:transform var(--t-ui) var(--sp-ui);}` +
    `${T} .res.open .more .turn{transform:rotate(180deg);}` +
    `${T} .fold{display:grid;grid-template-rows:0fr;opacity:0;visibility:hidden;padding-right:12px;transition:grid-template-rows var(--t-lay) var(--sp-lay),opacity var(--t-move),visibility 0s var(--t-lay);}` +
    `${T} .fold>*{display:block;min-height:0;overflow:hidden;padding-top:8px;}` +
    `${T} .res.open .fold{grid-template-rows:1fr;opacity:1;visibility:visible;transition-delay:0s;}` +
    `${T} .rows{display:block;}` +
    `${T} .wr{display:flex;align-items:center;gap:12px;width:100%;min-height:48px;padding:6px 0;text-align:left;border-top:1px solid var(--gd-rule);}` +
    `${T} .wr:first-child{border-top:0;}` +
    `${T} .wr>span{flex:1;min-width:0;}` +
    `${T} .wr b{display:block;font:500 15px/20px var(--f-ui);}` +
    `${T} .wr small{display:block;font:400 12px/16px var(--f-ui);color:var(--gd-ink2);}` +
    `${T} .wr em{flex:none;font:500 15px/20px var(--f-ui);font-style:normal;font-variant-numeric:tabular-nums;white-space:nowrap;transition:color var(--t-move);}` +
    `${T} .wr.wait em{color:var(--gd-ink2);}` +
    `${T} .wr.sum{border-top-color:color-mix(in srgb,var(--gd-ink) 38%,transparent);}` +
    `${T} .wr.cur b,${T} .wr.cur em{font-weight:650;}` +
    `${T} .wr.low em{color:var(--gd-flag);}` +
    `${T} .wr[aria-disabled=true]{cursor:default;}` +
    `${T} .wr:focus-visible{outline-offset:2px;border-radius:8px;}` +
    `@media (hover:hover){${T} .wr:not([aria-disabled=true]):hover{background:var(--gd-hover);}}` +
    // The form pane's content (4): wells 8 apart; inside a well, fields 8 apart.
    `${T} .main{min-width:0;}` +
    `${T} .x,${T} .x2{display:grid;gap:8px;}${T} .x>*,${T} .x2>*{min-width:0;}` +
    `${T} .gd-well{transition:box-shadow var(--t-move);}` +
    `${T} .gd-well.bad{box-shadow:${EDGE},var(--wellbox);}` +
    `${T} .sx .req{font-style:normal;color:var(--gd-flag);font-weight:600;margin-left:-3px;}` +
    `${T} .sx .req{margin-left:3px;}` +
    `${T} .hrow{display:flex;flex-direction:row;align-items:center;justify-content:space-between;gap:12px;margin:-6px -8px 0 0;}` +
    `${T} .hrow .wh{margin:0;}` +
    `${T} .tb{min-height:44px;min-width:44px;padding:0 8px;border-radius:12px;font:650 14px/20px var(--f-ui);color:var(--gd-ink);text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:4px;}` +
    `${T} .f{display:block;min-width:0;}` +
    `${T} .fg{display:flex;flex-direction:row;flex-wrap:wrap;gap:8px;margin-top:8px;}` +
    `${T} .fg>*{flex:1 1 128px;min-width:0;}` +
    `${T} .fg .hp{flex:2 1 200px;}${T} .hp .fg{margin-top:0;}` +
    `${T} .sub{display:block;margin:14px 0 6px;font:500 12px/16px var(--f-ui);color:var(--gd-ink2);}` +
    `${T} .sx{margin-top:6px;}` +
    `${T} .msg{display:flex;gap:6px;padding:4px 16px 0;font:500 14px/20px var(--f-ui);color:var(--gd-flag);}` +
    `${T} .msg:empty{display:none;}${T} .msg .i{margin-top:2px;}` +
    `${T} .msg.in{animation:gd-intake-drop var(--t-move) ${OUT};}` +
    `@keyframes gd-intake-drop{from{opacity:0;transform:translateY(-4px)}}` +
    `${T} .hlp{display:block;margin-top:8px;min-height:16px;padding:0 16px;font:400 12px/16px var(--f-ui);color:var(--gd-ink2);text-wrap:pretty;}` +
    `${T} .hlp:empty{display:none;}` +
    `${T} .hlp.c4{margin-top:4px;padding:0;}` +
    `${T} .gd-well>.hlp,${T} .gd-well>.msg{padding-left:0;padding-right:0;}` +
    `${T} .vl{display:block;margin-top:4px;font:500 16px/20px var(--f-ui);text-wrap:pretty;}` +
    `${T} .vl.q{font-weight:400;color:var(--gd-ink2);}` +
    `${T} .ends{display:flex;justify-content:space-between;gap:12px;font:400 12px/16px var(--f-ui);color:var(--gd-ink2);}` +
    `${T} .acc{display:block;margin-top:6px;}` +
    `${T} .pad{display:block;padding:2px 0 14px;}${T} .pad .fg{margin-top:0;}` +
    // The Goal part's intake values (5.8): the value line 14/20, 10 under the pace choice; the target weight 8 under the goal choice.
    `${T} .tw{display:block;margin-top:8px;}` +
    `${T} .gd-well .vl.pv{margin-top:10px;font-size:14px;}` +
    // The multi-line well (shared 9.46), here 76 tall at least.
    `${T} .ta{position:relative;display:block;border-radius:16px;background:var(--gd-well);box-shadow:var(--wellbox);transition:background-color var(--t-fade) linear;}` +
    `${T} .ta:has(textarea:focus){background:var(--gd-field);outline:2px solid var(--gd-focus);outline-offset:-2px;}` +
    `${T} .ta .lb{position:absolute;left:16px;right:16px;top:8px;z-index:1;font:500 12px/16px var(--f-ui);color:var(--gd-ink2);pointer-events:none;}` +
    `${T} .ta:has(textarea:focus) .lb{color:var(--gd-ink);}` +
    `${T} .ta textarea{display:block;width:100%;min-height:76px;max-height:200px;padding:28px 16px 10px;border:0;border-radius:inherit;background:none;outline:0;resize:none;color:var(--gd-ink);caret-color:var(--gd-ink);font:400 16px/24px var(--f-ui);field-sizing:content;overflow-wrap:anywhere;scrollbar-width:thin;scrollbar-color:var(--gd-rule) transparent;}` +
    `${T} .ta textarea::placeholder{color:var(--gd-placeholder);}` +
    `${T} .ta+.hlp{padding:0 16px;}` +
    // The switch row and the chip (5.9).
    `${T} .sws{display:block;}` +
    `${T} .swr{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:52px;padding:6px 0;text-align:left;border-top:1px solid var(--gd-rule);}` +
    `${T} .swr:first-child{border-top:0;}` +
    `${T} .swr b{display:block;font:500 16px/20px var(--f-ui);}` +
    `${T} .swr i{flex:none;position:relative;width:48px;height:28px;border-radius:14px;background:var(--gd-well);box-shadow:var(--wellbox),inset 0 0 0 1px var(--gd-rule);transition:background-color var(--t-move);}` +
    `${T} .swr i::after{content:"";position:absolute;left:3px;top:3px;width:22px;height:22px;border-radius:50%;background:var(--gd-ink2);transition:transform var(--t-ui) var(--sp-ui),background-color var(--t-move);}` +
    `${T} .swr[aria-checked=true] i{background:var(--gd-lens);}` +
    `${T} .swr[aria-checked=true] i::after{transform:translateX(20px);background:var(--gd-on-lens);}` +
    `${T} .swr:focus-visible{outline-offset:2px;border-radius:8px;}` +
    `${T} .chips{display:flex;flex-wrap:wrap;gap:8px;padding:2px 0 4px;}` +
    `${T} .chip{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 14px;border-radius:22px;font:500 14px/20px var(--f-ui);color:var(--gd-ink2);background:var(--gd-field);box-shadow:inset 0 0 0 1px var(--gd-rule);` +
    `transition:background-color var(--t-move),color var(--t-fade) linear,transform var(--t-rel) var(--sp-ui);}` +
    `${T} .chip .i{width:0;height:16px;opacity:0;transition:width var(--t-ui) var(--sp-ui),opacity var(--t-fade) linear;}` +
    `${T} .chip[aria-pressed=true]{background:var(--gd-lens);color:var(--gd-on-lens);font-weight:650;box-shadow:none;}` +
    `${T} .chip[aria-pressed=true] .i{width:16px;opacity:1;}` +
    `${T} .chip:focus-visible{outline-offset:2px;}` +
    `${T} .chip.use{margin-top:8px;color:var(--gd-ink);font-weight:650;}` +
    `${T} .chip.add{color:var(--gd-ink);font-weight:650;}${T} .chip.add .i{width:16px;opacity:1;}` +
    // The activity stops (shared 9.45).
    `${T} .adh{position:relative;display:block;height:44px;margin-top:2px;}` +
    `${T} .adh .rail{position:absolute;left:22px;right:22px;top:19px;height:6px;border-radius:3px;background:var(--gd-well);box-shadow:var(--wellbox),inset 0 0 0 1px var(--gd-rule);}` +
    `${T} .adh .fill{position:absolute;left:0;top:0;bottom:0;width:calc(var(--v,0)*100%);border-radius:3px;background:var(--gd-lens);transition:width var(--t-ui) var(--sp-ui),opacity var(--t-move);}` +
    `${T} .adh .stops{position:absolute;inset:0;display:flex;justify-content:space-between;}` +
    `${T} .adh .stops button{position:relative;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;}` +
    `${T} .adh .stops button::before{content:"";width:8px;height:8px;border-radius:50%;background:var(--gd-ink2);box-shadow:0 0 0 2px var(--gd-g2f);transition:opacity var(--t-fade) linear,scale var(--t-rel) var(--sp-ui);}` +
    `${T} .adh .stops button[aria-checked=true]::before{opacity:0;}` +
    `@media (hover:hover){${T} .adh .stops button:hover::before{scale:1.4;}}` +
    `${T} .adh .stops button:focus-visible{outline-offset:-4px;}` +
    `${T} .adh .knob{position:absolute;top:8px;left:calc(8px + var(--v,0)*(100% - 44px));width:28px;height:28px;border-radius:50%;background:var(--gd-lens);box-shadow:0 1px 0 rgba(255,255,255,.3) inset,0 6px 14px -6px rgba(0,0,0,.45);pointer-events:none;transition:left var(--t-ui) var(--sp-ui),scale var(--t-rel) var(--sp-ui),opacity var(--t-fade) linear;}` +
    `${T} .adh .knob::after{content:"";position:absolute;inset:11px;border-radius:50%;background:var(--gd-on-lens);}` +
    `${T} .adh.unset .knob{opacity:0;scale:.5;}${T} .adh.unset .fill{opacity:0;}` +
    `${T} .adh:has(button:active) .knob{scale:1.14;}` +
    // The safety banners (5.10): alert wells in the state's colour that drop in (7.7); the safety lines under the
    // working (5.5) rise in as a changed small line does.
    `${T} .ban{display:grid;gap:8px;overflow:hidden;}${T} .ban:empty{position:absolute;}` +
    `${T} .bn{display:flex;gap:8px;border-radius:16px;padding:12px 16px;background:var(--gd-well);box-shadow:var(--wellbox),inset 0 0 0 1px color-mix(in srgb,var(--c) 62%,transparent);font:400 14px/20px var(--f-ui);color:var(--gd-ink);text-wrap:pretty;animation:gd-intake-drop var(--t-move) ${OUT};}` +
    `${T} .bn .i{color:var(--c);margin-top:2px;}` +
    `${T} .bn b{display:block;color:var(--c);font-weight:650;}` +
    `${T} .lines{display:grid;gap:4px;margin-top:10px;}` +
    `${T} .kind{display:inline-flex;align-items:flex-start;gap:6px;font:650 14px/20px var(--f-ui);color:var(--c);animation:gd-intake-line var(--t-lay) var(--sp-lay);}` +
    `${T} .kind .i{margin-top:2px;}` +
    `@keyframes gd-intake-line{from{opacity:0;transform:translateY(6px)}}` +
    // The review's rows (5.12).
    `${T} .kv{list-style:none;padding:0;margin:0;}` +
    `${T} .kv li{display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:36px;padding:8px 0;font:400 14px/20px var(--f-ui);border-top:1px solid var(--gd-rule);}` +
    `${T} .kv li:first-child{border-top:0;}` +
    `${T} .kv span{color:var(--gd-ink2);flex:none;}` +
    `${T} .kv b{font-weight:500;min-width:0;text-align:right;overflow-wrap:anywhere;font-variant-numeric:tabular-nums;}` +
    `${T} .alert{display:flex;gap:8px;border-radius:16px;padding:12px 16px;background:var(--gd-well);box-shadow:var(--wellbox),${EDGE};font:500 14px/20px var(--f-ui);color:var(--gd-flag);scroll-margin:24px 0 100px;animation:gd-intake-drop var(--t-move) ${OUT};}` +
    `${T} .alert.foot{margin-top:8px;}` +
    `${T} .alert .i{flex:none;margin-top:2px;}` +
    `${T} .alert span{color:var(--gd-ink);font-weight:400;min-width:0;}` +
    `${T} .alert b{display:block;color:var(--gd-flag);font-weight:500;}` +
    `${T} .alert span>span{display:block;overflow-wrap:anywhere;}` +
    `${T} .sig{position:relative;display:block;height:160px;border-radius:16px;background:var(--gd-field);box-shadow:inset 0 0 0 1px var(--gd-rule);overflow:hidden;touch-action:none;cursor:crosshair;}` +
    `${T} .sig::before{content:"";position:absolute;left:24px;right:24px;bottom:44px;border-top:1px dashed var(--gd-rule);}` +
    `${T} .sig .who-signs{position:absolute;left:24px;right:24px;bottom:16px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font:400 12px/16px var(--f-ui);color:var(--gd-ink2);pointer-events:none;}` +
    `${T} .sig.bad{box-shadow:${EDGE};}` +
    `${T} .sig:focus-visible{outline-offset:2px;}` +
    // The path chart (5.13): drawn by a wipe from the left (7.15).
    `${T} .jcw{margin-top:8px;}` +
    `${T} .jc{display:block;width:100%;height:96px;overflow:visible;}` +
    `${T} .jc .wipe{animation:gd-intake-wipe 700ms var(--out);}` +
    `@keyframes gd-intake-wipe{from{width:0}}` +
    `${T} .jc .ax{stroke:var(--gd-rule);stroke-width:1;}` +
    `${T} .jc .pa{fill:none;stroke:var(--gd-lens);stroke-width:2;stroke-linecap:round;stroke-dasharray:.012 .028;}` +
    `${T} .jc .rec{fill:none;stroke:var(--gd-ink2);stroke-width:1.5;stroke-linecap:round;stroke-dasharray:2 5;opacity:.7;}` +
    `${T} .jc circle.rec{fill:var(--gd-ink2);stroke:none;}` +
    `${T} .jc .dt{fill:var(--gd-lens);}` +
    `${T} .jc .gl{fill:var(--gd-g2f);stroke:var(--gd-lens);stroke-width:2;}` +
    `${T} .jc .hot{stroke:var(--gd-flag);}` +
    `${T} .jc text{font:500 12px/16px var(--f-ui);fill:var(--gd-ink2);font-variant-numeric:tabular-nums;}` +
    `${T} .jc text.b{fill:var(--gd-ink);font-weight:650;}` +
    `${T} .jnote{margin:0;font:400 14px/20px var(--f-ui);color:var(--gd-ink2);text-wrap:pretty;}` +
    // The in-flow note when the coach's settings did not load.
    `${T} .enote{padding-top:8px;}` +
    // The action bar (shared 9.44): the dock's material where the dock sits, sticky inside the deck.
    // Sticky inside the scroller's padding as in the file: 24 above the phone's foot, 16 from 1024 (3.1, 3.2).
    `${T} .bar{position:sticky;bottom:calc(var(--safe-b) + 24px);z-index:7;display:block;border-radius:26px;}` +
    `${T} .bar-in{display:flex;flex-direction:row;gap:8px;padding:8px;border-radius:26px;}` +
    `${T} .bar .a-go{display:flex;flex:1;min-width:0;}${T} .bar .a-qb{display:flex;flex:none;}${T} .bar .a-go>*{flex:1;min-width:0;}` +
    // Loading (section 6): the real layout, its wells breathing (shared 9.8), nothing pressable.
    `@keyframes gd-intake-breathe{to{opacity:.35}}` +
    `${T} .loading .gd-well{color:transparent!important;background:var(--gd-field)!important;box-shadow:none!important;animation:gd-intake-breathe 1.3s ease-in-out infinite alternate;}` +
    `${T} .loading .gd-well>*{visibility:hidden;}` +
    `${T} .loading .res,${T} .loading .main,${T} .loading .bar{pointer-events:none;}` +
    `${T} .loading .more{opacity:0;}` +
    // A draft on its way (14.2 item 5): the working says nothing about its answers yet, so its words breathe too.
    `${T} .held .hsb,${T} .held .wr b,${T} .held .wr small,${T} .held .wr em{color:transparent!important;border-radius:8px;background:var(--gd-field);animation:gd-intake-breathe 1.3s ease-in-out infinite alternate;}` +
    // Under 360 (3.5).
    `@media (max-width:359px){${T} .chip{padding:0 10px;}${T} .res-in{padding-left:16px;}${T} .hn{font-size:24px;line-height:28px;}}` +
    // Desktop: the sidebar shell (3.2, 3.3).
    `@media (min-width:1024px){` +
    `${T} .gd-veil{background:linear-gradient(90deg,var(--gd-veil) 0,var(--gd-veil) calc(${GD_SIDE_START} + 40px + min(1040px,100vw - ${GD_SIDE_CLEAR})),transparent calc(${GD_SIDE_START} + 320px + min(1040px,100vw - ${GD_SIDE_CLEAR})));}` +
    `${T} .app{max-width:none;}` +
    `${T} .col{inset:24px 16px 0 ${GD_SIDE_START};}${gdSideMoveCss(`${T} .col`)}` +
    `${T} .head{gap:12px;max-width:1040px;}` +
    `${T} .head .hb{order:9;}` +
    `${T} .head .h1{margin-right:auto;}${T} .head .savec{font-size:14px;}` +
    `${T} .h1{flex:none;font-size:48px;line-height:52px;letter-spacing:-.03em;}` +
    `${T} .who{font-size:16px;line-height:24px;margin:0;}` +
    `${T} .rsmp{margin:8px 0 0;}` +
    `${T} .steps{display:inline-flex;align-self:flex-start;width:max-content;margin-top:12px;}` +
    `${T} .deck{margin-top:16px;max-width:1040px;display:grid;grid-template-columns:minmax(0,1fr) 360px;gap:0 16px;align-items:start;}` +
    `${T} .lc{display:block;grid-area:1/1;}` +
    `${T} .res,${T} .res.open{grid-area:1/2;position:sticky;top:0;}${T} .res-in{padding:24px;}` +
    `${T} .hero{display:block;min-height:0;}` +
    `${T} .hn{font-size:40px;line-height:44px;}` +
    `${T} .hsb{margin-top:4px;}` +
    `${T} .more{display:none;}` +
    `${T} .fold{grid-template-rows:1fr;opacity:1;visibility:visible;padding-right:0;}` +
    `${T} .fold>*{padding-top:12px;}` +
    `${T} .hrow{margin:-8px -8px 0 0;}` +
    `${T} .bar{margin-top:12px;bottom:16px;}` +
    `${T} .bar-in{justify-content:space-between;}` +
    `${T} .bar .a-go{flex:0 1 300px;margin-left:auto;}` +
    `}` +
    `@media (min-width:1024px) and (max-width:1279px){${T} .deck{grid-template-columns:minmax(0,1fr) 320px;}}` +
    // The phone dock leaves while the intake is open (shared 9.44, O295).
    `@media (max-width:1023px){` +
    `[data-gd-nav]{transition:transform 492ms ${linear('layout')},opacity 240ms,visibility 0s;}` +
    `[data-gd-nav][data-gd-away=on]{transform:translateY(calc(100% + 40px));opacity:0;visibility:hidden;transition:transform 180ms ${IN},opacity 180ms,visibility 0s 180ms;}` +
    `}` +
    `@media (max-width:1023px) and (prefers-reduced-motion:reduce){[data-gd-nav],[data-gd-nav][data-gd-away=on]{transform:none;transition:opacity 120ms,visibility 0s 120ms;}}` +
    `${T}${T} .ask-s{position:fixed;inset:0;z-index:60;background:var(--gd-scrim);opacity:0;pointer-events:none;transition:opacity var(--t-move);}` +
    `${T}${T} .ask-s.on{opacity:1;pointer-events:auto;}` +
    `${T}${T} .ask{position:fixed;inset:0;z-index:61;margin:auto;width:min(360px,calc(100% - 32px));height:fit-content;opacity:0;pointer-events:none;transform:translateY(4%) scale(.96);transition:opacity ${ASK_OUT_MS}ms,transform ${ASK_OUT_MS}ms ${IN};}` +
    `${T}${T} .ask.on{opacity:1;pointer-events:auto;transform:none;transition:opacity var(--t-move),transform ${GD_MS.card}ms ${cssBezier(GD_BEZIER.card)};}` +
    `${T}${T}.rm .ask{transform:none;}` +
    `${T} .ask-in{position:relative;padding:24px;outline:0;}` +
    `${T} .ask-t{margin:0;font:650 22px/28px var(--f-display);letter-spacing:-.02em;text-wrap:balance;}` +
    `${T} .ask-p{margin:6px 0 0;font:400 15px/22px var(--f-ui);color:var(--gd-ink2);text-wrap:pretty;overflow-wrap:anywhere;}` +
    `${T} .ask-b{display:flex;gap:8px;margin-top:20px;}` +
    `${T} .ask-b button{flex:1 1 0;min-width:0;height:48px;border-radius:14px;font:500 15px/24px var(--f-ui);white-space:nowrap;}` +
    `${T} .ask-b .keep{padding:0 16px;background:var(--gd-field);box-shadow:inset 0 0 0 1px var(--gd-rule);}` +
    `${T} .ask-b .drop{background:var(--gd-flag);color:var(--gd-base);font-weight:650;}` +
    `${T} .ask-b button[aria-busy=true]{opacity:.8;}` +
    `${T} .ask-b button[aria-disabled=true]{opacity:.45;cursor:default;transform:none;}` +
    // The food search sheet (5.22), inside the shared sheet.
    `.gd-isheet{display:grid;gap:8px;margin-top:16px;}` +
    `.gd-isheet .fres{display:block;max-height:312px;overflow:auto;scrollbar-width:thin;scrollbar-color:var(--gd-rule) transparent;}` +
    `.gd-isheet .mi{display:flex;align-items:center;gap:12px;width:100%;min-height:52px;padding:6px 12px;border:0;border-radius:16px;background:none;color:var(--gd-ink);cursor:pointer;text-align:left;font:500 16px/20px ${gdFontFace('ui', 500).fontFamily};}` +
    `.gd-isheet .mi .fn{flex:1;min-width:0;}` +
    `.gd-isheet .mi .fa{flex:none;font-size:14px;font-weight:650;}` +
    `.gd-isheet .mi[aria-pressed=true] .fa{color:var(--gd-ink2);font-weight:500;}` +
    `@media (hover:hover){.gd-isheet .mi:hover{background:var(--gd-hover);}}` +
    `.gd-isheet .jnote{display:block;padding:12px;font:400 14px/20px ${gdFontFace('ui', 400).fontFamily};color:var(--gd-ink2);}` +
    // Reduced motion (shared 10.6): fades and cuts only, nothing left hidden.
    `${T}.rm *,${T}.rm *::before,${T}.rm *::after{transition-property:opacity,background-color,color,visibility!important;transition-duration:120ms!important;transition-delay:0s!important;animation:none!important;}` +
    `${T}.rm [data-press]:active{transform:none;opacity:.8;}`
  );
};
