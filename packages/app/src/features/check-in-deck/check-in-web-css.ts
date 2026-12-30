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
import { gdDockAwayCss } from '../../glass-deck/gd-dock/gd-dock-away-css';
import { gdBarClear, gdBarRest } from '../../glass-deck/gd-screen-scroll/gd-screen-scroll-web-css';
import { planDeckReasonCss } from '../plan-deck/plan-deck-reason-css';

export const CHECK_IN_STYLE_HREF = 'gd-checkin';

const linear = (name: 'control' | 'layout') => `linear(${gdSpringCurve(name).points.join(',')})`;
const FALLBACK = cssBezier(GD_BEZIER.controlFallback);
const IN = 'cubic-bezier(.5,0,.9,.4)';

/**
 * Web: the check-in's stylesheet (docs/revamp/design/check-in/design.md 3 to 7; shared 9.43 to 9.51), the
 * approved prototype's check-in rules scoped under `.gd-checkin`, reading only the `--gd-*` tokens. Glass, wells,
 * fields, the accordion, the sheet and the buttons are the shared parts with their own stylesheets; this file
 * adds the layout and the parts the check-in introduced. Normal figures throughout (O200; 14.3).
 */
export const checkInWebCss = (): string => {
  const T = '.gd-checkin';
  return (
    `${T}${T}{--t-fade:${GD_MS.fade}ms;--t-move:${GD_MS.move}ms;--t-ui:${GD_MS.ui}ms;--t-rel:${GD_MS.release}ms;--t-lay:492ms;` +
    `--sp-ui:${FALLBACK};--sp-lay:${FALLBACK};--out:${cssBezier(GD_BEZIER.out)};` +
    `--f-ui:${gdFontFace('ui', 400).fontFamily};--f-display:${gdFontFace('display', 650).fontFamily};` +
    `--wellbox:inset 0 2px 4px -1px var(--gd-well-sh),inset 0 -1px 0 var(--gd-well-lo),0 1px 0 var(--gd-well-lip);` +
    `--safe-t:env(safe-area-inset-top,0px);--safe-b:env(safe-area-inset-bottom,0px);` +
    `position:absolute;inset:0;overflow:hidden;color:var(--gd-ink);font:400 16px/24px var(--f-ui);}` +
    `@supports (transition-timing-function:linear(0,1)){${T}{--sp-ui:${linear('control')};--sp-lay:${linear('layout')};}}` +
    `${T} *{box-sizing:border-box;}` +
    `${T} .sr{position:absolute;width:1px;height:1px;margin:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap;}` +
    `${T} [role=button]:focus-visible,${T} button:focus-visible{outline:2px solid var(--gd-focus);outline-offset:-3px;}` +
    `${T} .a-go [role=button]:focus-visible,${T} .row2.ask>:last-child [role=button]:focus-visible{outline-color:var(--gd-on-lens);outline-offset:-4px;}` +
    // The column (3.1); it scrolls in the shared GdScreenScroll, `wide` into the 16 px gutters (3.7; shared 9.43).
    `${T} .app{position:relative;z-index:1;width:100%;height:100%;max-width:520px;margin:0 auto;}` +
    `${T} .col{position:absolute;inset:calc(var(--safe-t) + 12px) 16px 0;}` +
    `${T} .hdr{display:block;}` +
    // The head (5.1): the round back button, the title, earlier and later.
    `${T} .head{display:flex;flex-direction:row;align-items:center;gap:8px;min-height:52px;}` +
    `${T} .h1{flex:1;min-width:0;margin:0;font:650 24px/28px var(--f-display);letter-spacing:-.02em;color:var(--gd-ink-sky);}` +
    `${T} .hb .gd-glass,${T} .bk2 .gd-glass{box-shadow:none;}` +
    `${T} .hb{flex:none;color:var(--gd-ink);}` +
    `${T} .pn{display:flex;flex-direction:row;gap:4px;}` +
    `${T} .pn .off,${T} .bk1.off,${T} .bk2.off{opacity:.4;cursor:default;}` +
    `${T} .bk2{display:none;color:var(--gd-ink);}` +
    `${T} .bkn{font:500 15px/20px var(--f-ui);color:var(--gd-ink);}` +
    // The who line (5.2).
    `${T} .who{display:flex;flex-direction:row;flex-wrap:wrap;align-items:center;gap:0 8px;min-height:20px;margin:0 0 12px;font:400 14px/20px var(--f-ui);color:var(--gd-ink-sky);}` +
    `${T} .who .nm{font-weight:650;min-width:0;overflow-wrap:anywhere;}` +
    `${T} .kind{display:inline-flex;flex-direction:row;align-items:center;gap:6px;font-weight:650;color:var(--c);}` +
    `${T} .kind .ic{display:flex;}` +
    `${T} .pop{animation:gd-check-pop var(--t-rel) var(--sp-ui);}` +
    `@keyframes gd-check-pop{35%{transform:scale(1.16)}}` +
    `${T} .offl{display:grid;grid-template-rows:0fr;opacity:0;visibility:hidden;transition:grid-template-rows var(--t-lay) var(--sp-lay),opacity var(--t-move),visibility 0s var(--t-lay);}` +
    `${T} .offl>*{min-height:0;overflow:hidden;}` +
    `${T} .offl.on{grid-template-rows:1fr;opacity:1;visibility:visible;transition-delay:0s;}` +
    `${T} .offl-in{padding-bottom:12px;align-items:flex-start;}` +
    // The deck (4.2): a flex column with the form and the bar as its own items under 1024; never a grid row.
    `${T} .deck{display:flex;flex-direction:column;gap:12px;}` +
    `${T} .lc{display:contents;}` +
    `${T} .deck>*,${T} .lc>*{min-width:0;}` +
    `${T} .main input,${T} .main textarea,${T} .adh button,${T} .ah,${T} .alert{scroll-margin:24px 0 ${gdBarClear('bar')};}` +
    // The entrance (7.1): the blocks rise from 12 px on the layout spring, 40 ms apart. `backwards`, not `both`: a
    // finished animation left in effect would make the block a backdrop root and take the blur off its glass.
    `@keyframes gd-check-rise{from{opacity:0;transform:translateY(12px)}}` +
    `${T} .rise .res,${T} .rise .main,${T} .rise .bar{animation:gd-check-rise var(--t-lay) var(--sp-lay) backwards;}` +
    `${T} .rise .main{animation-delay:40ms;}${T} .rise .bar{animation-delay:80ms;}` +
    // The last check-in (5.3; the Tools results pane, not pinned on the phone).
    `${T} .res-in{border-radius:28px;padding:12px 8px 12px 20px;}` +
    // The hidden heading keeps 1 px in the flow, as the approved file's does (its pane is 97 tall).
    `${T} .res-in>.sr{position:static;}` +
    `${T} .top{display:flex;flex-direction:row;align-items:center;gap:4px;}` +
    `${T} .hero{flex:1;min-width:0;display:flex;flex-direction:row;align-items:center;gap:12px;min-height:72px;}` +
    `${T} .hm{flex:1;min-width:0;}` +
    `${T} .hl{display:block;font:500 12px/16px var(--f-ui);color:var(--gd-ink2);}` +
    `${T} .hn{display:block;font:650 28px/32px var(--f-display);letter-spacing:-.02em;overflow-wrap:anywhere;color:var(--gd-ink);}` +
    `${T} .hn .u{font:500 14px/20px var(--f-ui);letter-spacing:0;color:var(--gd-ink2);white-space:nowrap;}` +
    `${T} .hsb{display:block;min-height:20px;font:400 14px/20px var(--f-ui);color:var(--gd-ink2);text-wrap:pretty;}` +
    `${T} .side{flex:none;display:grid;gap:4px;margin:0;transition:opacity var(--t-move);}` +
    `${T} .side>*{display:flex;flex-direction:row;gap:8px;justify-content:flex-end;align-items:baseline;}` +
    `${T} .side dt{font:500 12px/16px var(--f-ui);color:var(--gd-ink2);}` +
    `${T} .side dd{margin:0;font:650 14px/20px var(--f-ui);color:var(--gd-ink);}` +
    `${T} .more{flex:none;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;border:0;padding:0;background:none;color:var(--gd-ink2);cursor:pointer;}` +
    `${T} .turn{display:flex;transition:transform var(--t-ui) var(--sp-ui);}` +
    `${T} .res.open .more .turn{transform:rotate(180deg);}` +
    `${T} .fold{display:grid;grid-template-rows:0fr;opacity:0;visibility:hidden;padding-right:12px;transition:grid-template-rows var(--t-lay) var(--sp-lay),opacity var(--t-move),visibility 0s var(--t-lay);}` +
    `${T} .fold>*{min-height:0;margin-inline:-4px;padding-inline:4px;overflow:hidden;}` +
    `${T} .res.open .fold{grid-template-rows:1fr;opacity:1;visibility:visible;transition-delay:0s;}` +
    `${T} .fh{display:block;margin:12px 0 2px;font:500 12px/16px var(--f-ui);color:var(--gd-ink2);}` +
    `${T} .fn{display:block;padding-bottom:10px;font:400 14px/20px var(--f-ui);text-wrap:pretty;overflow-wrap:anywhere;white-space:pre-wrap;}` +
    `${T} .kv{list-style:none;padding:0;margin:0;border-top:1px solid var(--gd-rule);}` +
    `${T} .kv li{display:flex;flex-direction:row;align-items:center;justify-content:space-between;gap:16px;min-height:36px;padding:8px 0;font:400 14px/20px var(--f-ui);border-top:1px solid var(--gd-rule);}` +
    `${T} .kv li:first-child{border-top:0;}` +
    `${T} .kv .k{flex:1 1 auto;min-width:0;color:var(--gd-ink2);}` +
    `${T} .kv .v{flex:none;white-space:nowrap;font-weight:500;color:var(--gd-ink);}` +
    `${T} .tcap{display:flex;flex-direction:row;justify-content:space-between;gap:12px;margin-top:6px;padding-bottom:4px;font:400 12px/16px var(--f-ui);color:var(--gd-ink2);}` +
    `${T} .tcap i{font-style:normal;display:inline-flex;align-items:center;gap:6px;}` +
    `${T} .tcap i::before{content:"";width:14px;border-top:2px solid var(--gd-lens);}` +
    `${T} .tcap i+i::before{border-top:2px dotted var(--gd-ink2);}` +
    // The form (5.5 to 5.9).
    `${T} .main{min-width:0;}` +
    `${T} .hlp{display:block;margin-top:8px;min-height:16px;padding:0 16px;font:400 12px/16px var(--f-ui);color:var(--gd-ink2);text-wrap:pretty;}` +
    `${T} .hlp b{font-weight:500;color:var(--gd-ink);}` +
    `${T} .hlp.c{display:flex;flex-direction:row;gap:6px;margin-top:4px;font:500 14px/20px var(--f-ui);color:var(--c);}` +
    `${T} .hlp.c>*{color:inherit;}` +
    `${T} .hlp.c b{color:inherit;}` +
    `${T} .hlp .ic{display:flex;margin-top:2px;flex:none;}` +
    `${T} .msg-in{animation:gd-check-drop var(--t-move) ${cssBezier(GD_BEZIER.out)};}` +
    `@keyframes gd-check-drop{from{opacity:0;transform:translateY(-4px)}}` +
    `${T} .gd-well{transition:box-shadow var(--t-move);}` +
    `${T} .gd-well.bad{box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--gd-flag) 62%,transparent),var(--wellbox);}` +
    `${T} .vl{display:block;margin-top:4px;font:500 16px/20px var(--f-ui);text-wrap:pretty;}` +
    `${T} .vl.q{font-weight:400;color:var(--gd-ink2);}` +
    `${T} .ends{display:flex;flex-direction:row;justify-content:space-between;gap:12px;font:400 12px/16px var(--f-ui);color:var(--gd-ink2);}` +
    `${T} .sub{display:block;margin:14px 0 6px;font:500 12px/16px var(--f-ui);color:var(--gd-ink2);}` +
    `${T} .pad{padding:2px 0 14px;}` +
    `${T} .pad .sub:first-child{margin-top:2px;}` +
    `${T} .fg{display:flex;flex-direction:row;flex-wrap:wrap;gap:8px;}` +
    `${T} .fg>*{flex:1 1 128px;min-width:0;}` +
    `${T} .pad .hlp.e{padding:0;}` +
    // The multi-line well (shared 9.46).
    `${T} .ta{position:relative;border-radius:16px;background:var(--gd-well);box-shadow:var(--wellbox);transition:background-color var(--t-fade) linear;}` +
    `${T} .ta:has(textarea:focus){background:var(--gd-field);outline:2px solid var(--gd-focus);outline-offset:-2px;}` +
    `${T} .ta .lb{position:absolute;left:16px;right:16px;top:8px;z-index:1;font:400 12px/16px var(--f-ui);color:var(--gd-ink2);pointer-events:none;}` +
    `${T} .ta:has(textarea:focus) .lb{color:var(--gd-ink);}` +
    `${T} .ta textarea{display:block;width:100%;min-height:104px;max-height:200px;padding:28px 16px 10px;border:0;border-radius:inherit;background:none;outline:0;resize:none;color:var(--gd-ink);caret-color:var(--gd-ink);font:400 16px/24px var(--f-ui);field-sizing:content;overflow-wrap:anywhere;scrollbar-width:thin;scrollbar-color:var(--gd-rule) transparent;}` +
    `${T} .ta textarea::placeholder{color:var(--gd-placeholder);}` +
    // The adherence stops (shared 9.45).
    `${T} .adh{position:relative;height:44px;margin-top:2px;}` +
    `${T} .adh .rail{position:absolute;left:22px;right:22px;top:19px;height:6px;border-radius:3px;background:var(--gd-well);box-shadow:var(--wellbox),inset 0 0 0 1px var(--gd-rule);}` +
    `${T} .adh .fill{position:absolute;left:0;top:0;bottom:0;width:calc(var(--v,0)*100%);border-radius:3px;background:var(--gd-lens);transition:width 390ms var(--sp-ui),opacity var(--t-move);}` +
    `${T} .adh .was{position:absolute;top:32px;left:calc(22px + var(--w,0)*(100% - 44px));width:2px;height:6px;margin-left:-1px;border-radius:1px;background:var(--gd-ink2);}` +
    `${T} .adh .stops{position:absolute;inset:0;display:flex;flex-direction:row;justify-content:space-between;}` +
    `${T} .adh .stops button{position:relative;width:44px;height:44px;border:0;padding:0;border-radius:50%;display:grid;place-items:center;background:none;cursor:pointer;}` +
    `${T} .adh .stops button::before{content:"";width:8px;height:8px;border-radius:50%;background:var(--gd-ink2);box-shadow:0 0 0 2px var(--gd-g2f);transition:opacity 140ms linear,scale var(--t-rel) var(--sp-ui);}` +
    `${T} .adh .stops button[aria-checked=true]::before{opacity:0;}` +
    `@media (hover:hover){${T} .adh .stops button:hover::before{scale:1.4;}}` +
    `${T} .adh .stops button:focus-visible{outline-offset:-4px;}` +
    `${T} .adh .knob{position:absolute;top:8px;left:calc(8px + var(--v,0)*(100% - 44px));width:28px;height:28px;border-radius:50%;background:var(--gd-lens);box-shadow:0 1px 0 rgba(255,255,255,.3) inset,0 6px 14px -6px rgba(0,0,0,.45);pointer-events:none;transition:left 390ms var(--sp-ui),scale var(--t-rel) var(--sp-ui),opacity 140ms linear;}` +
    `${T} .adh .knob::after{content:"";position:absolute;inset:11px;border-radius:50%;background:var(--gd-on-lens);}` +
    `${T} .adh.unset .knob{opacity:0;scale:.5;}${T} .adh.unset .fill{opacity:0;}` +
    `${T} .adh:has(button:active) .knob{scale:1.14;}` +
    // The alert well and the note well (shared 9.50).
    `${T} .alert{display:flex;flex-direction:row;gap:8px;border-radius:16px;padding:12px 16px;background:var(--gd-well);box-shadow:var(--wellbox),inset 0 0 0 1px color-mix(in srgb,var(--gd-flag) 62%,transparent);font:500 14px/20px var(--f-ui);color:var(--gd-flag);}` +
    `${T} .alert .ic,${T} .note .ic{display:flex;margin-top:2px;flex:none;}` +
    `${T} .alert .t{display:block;font-weight:500;color:var(--gd-flag);}` +
    `${T} .alert .s{display:block;font-weight:400;color:var(--gd-ink);}` +
    `${T} .page-note{z-index:2;pointer-events:none;}${T} .page-note [role=button]{pointer-events:auto;}` +
    `${T} .x{display:grid;gap:8px;}${T} .x>*{min-width:0;}` +
    `${T} .note .ic{color:var(--gd-over);}` +
    `${T} .note{display:flex;flex-direction:row;gap:10px;border-radius:16px;padding:12px 16px;background:var(--gd-well);box-shadow:var(--wellbox);font:400 14px/20px var(--f-ui);text-wrap:pretty;}` +
    // The action bar (shared 9.44): the dock's material where the dock sits, sticky inside the deck.
    `${T} .bar{position:sticky;bottom:${gdBarRest('bar')};z-index:7;border-radius:26px;transition:opacity var(--t-move),transform var(--t-lay) var(--sp-lay);}` +
    `${T} .bar-in{display:flex;flex-direction:row;gap:8px;padding:8px;border-radius:26px;}` +
    `${T} .bar .a-go{flex:1;min-width:0;}` +
    `${T} .bar .a-qb{flex:none;}` +
    `${T} .bar.leave{opacity:0;transform:translateY(16px);transition:opacity 180ms ${IN},transform 180ms ${IN};}` +
    // The finished check-in (5.13 to 5.19).
    `${T} .strip{display:flex;flex-direction:row;align-items:center;gap:12px;min-height:44px;padding:0 4px 0 8px;font:400 14px/20px var(--f-ui);}` +
    `${T} .vd{display:flex;flex-direction:column;border-radius:20px;padding:16px;background:var(--gd-thumb);box-shadow:inset 0 1px 0 var(--gd-edge-lo),inset 0 0 0 1px var(--gd-edge),0 10px 24px -14px var(--gd-lift-sh);}` +
    `${T} .vt{display:block;margin:0;font:650 22px/28px var(--f-display);letter-spacing:-.02em;text-wrap:balance;color:var(--gd-ink);}` +
    `${T} .vt:focus,${T} .h1:focus{outline:0;}` +
    `${T} .vr{display:block;margin-top:8px;max-width:52ch;font:400 16px/24px var(--f-ui);text-wrap:pretty;}` +
    `${T} .vr b,${T} .vt b{font-weight:650;}` +
    `${T} .vr+.vr{margin-top:6px;}` +
    `${T} .vr.small{margin-top:6px;font-size:14px;line-height:20px;color:var(--gd-ink2);}` +
    `${T} .flags{list-style:none;padding:0;margin:8px 0 0;display:grid;gap:4px;}` +
    `${T} .flags li{display:flex;flex-direction:row;gap:8px;font:650 16px/24px var(--f-ui);color:var(--gd-flag);}` +
    `${T} .flags .ic{display:flex;margin-top:3px;}` +
    `${T} .pace2{margin-top:14px;display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:8px 10px;align-items:center;font:400 14px/20px var(--f-ui);}` +
    `${T} .pace2 i{display:block;height:8px;border-radius:4px;background:var(--gd-lens);width:calc(var(--w)*100%);min-width:4px;transition:width var(--t-lay) var(--sp-lay);}` +
    `${T} .pace2 i.pl{opacity:.4;}` +
    `${T} .pace2 b{font-weight:650;text-align:right;white-space:nowrap;}` +
    `${T} .vd .kv{margin-top:12px;}` +
    `${T} .vd .kv .k{color:var(--gd-ink);}` +
    `${T} .vd .kv .v{font-weight:650;}` +
    `${T} .vd .kv s{text-decoration:none;font-weight:400;margin-right:6px;}` +
    `${T} .vd .kv s::after{content:" →";}` +
    `${T} .s-row{display:flex;flex-direction:row;flex-wrap:wrap;gap:8px;padding-top:16px;margin-top:auto;}` +
    `${T} .s-row>.go{flex:1 1 auto;min-width:150px;max-width:100%;flex-direction:row;}` +
    `${T} .vd .s-row>.go [role=button],${T} .vd .s-row>.qb [role=button] [dir=auto]{padding-inline:8px;}` +
    `${T} .s-row>.go:has(>.hold){flex-direction:column;}` +
    `${T} .s-row>.go>.hold{height:0;overflow:hidden;visibility:hidden;}` +
    `${T} .s-row>.go [role=button]>[dir=auto]{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}` +
    `${T} .s-row>.qb{flex:1 1 auto;}` +
    `${T} .pg{display:block;margin-top:8px;font:500 12px/16px var(--f-ui);text-align:center;}` +
    `${T} .vd .err{display:flex;flex-direction:row;gap:6px;margin-top:10px;font:500 14px/20px var(--f-ui);color:var(--gd-flag);}` +
    `${T} .vd .err .ic{display:flex;margin-top:2px;}` +
    `${T} .vready{display:block;margin-top:12px;font:400 16px/24px var(--f-ui);}` +
    `${T} .vready b{font-weight:650;}` +
    `${T} .diff{list-style:none;padding:0;margin:10px 0 0;border-top:1px solid var(--gd-rule);}` +
    `${T} .diff li{padding:8px 0;font:400 14px/20px var(--f-ui);border-bottom:1px solid var(--gd-rule);}` +
    `${T} .diff b{font-weight:650;}` +
    `${T} .fade-in{animation:gd-check-fade 240ms var(--out);}` +
    `@keyframes gd-check-fade{from{opacity:.4}}` +
    `${T} .after{display:flex;flex-direction:row;gap:8px;padding:4px 12px;font:400 14px/20px var(--f-ui);color:var(--gd-ink2);text-wrap:pretty;}` +
    `${T} .after .ic{display:flex;margin-top:2px;flex:none;}` +
    `${T} .after b{color:var(--gd-ink);font-weight:500;}` +
    `${T} .msgw .mt{display:block;padding:2px 0 10px;font:400 14px/20px var(--f-ui);text-wrap:pretty;}` +
    `${T} .msgw .s-row{padding-top:2px;}` +
    `${T} .hrow{display:flex;flex-direction:row;align-items:center;justify-content:space-between;gap:12px;margin:-6px -8px 0 0;}` +
    `${T} .hrow .wh{margin:0;}` +
    `${T} .tb:disabled{opacity:.4;cursor:default;}` +
    `${T} .tb{min-height:44px;padding:0 8px;border:0;border-radius:12px;background:none;color:var(--gd-ink);cursor:pointer;font:650 14px/20px var(--f-ui);text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:4px;}` +
    `${T} .dl li{align-items:flex-start;}` +
    `${T} .dl .v small{display:block;font:400 12px/16px var(--f-ui);color:var(--gd-ink2);text-align:right;}` +
    `${T} .dl .nt{flex-direction:column;align-items:stretch;gap:2px;}` +
    `${T} .dl .nt .v{font-weight:400;text-align:left;white-space:pre-wrap;overflow-wrap:anywhere;}` +
    // The leave sheet's buttons (5.22): side by side, 24 under the hint.
    `${T} .row2{display:flex;flex-direction:row;gap:8px;margin-top:24px;}` +
    `${T} .row2>*{flex:1 1 0;min-width:0;}` +
    `${T} .row2.ask{flex-wrap:wrap;}${T} .row2.ask>:first-child{flex:1 0 auto;}` +
    `${T} .row2.ask>:last-child{flex:999 1 0;min-width:max-content;flex-direction:row;}` +
    `${T} .note.ask{margin-top:16px;}${T} .ask b{font-weight:650;}` +
    // Loading (state 1): every block breathes in its own box (shared 9.8).
    `@keyframes gd-check-breathe{to{opacity:.35}}` +
    `${T} .loading .sk{color:transparent!important;border-radius:8px;background:var(--gd-field)!important;box-shadow:none!important;animation:gd-check-breathe 1.3s ease-in-out infinite alternate;}` +
    `${T} .loading .sk>*{visibility:hidden;}` +
    `${T} .loading .sk.f{border-radius:16px;}${T} .loading .adh.sk{border-radius:22px;}` +
    `${T} .loading .res,${T} .loading .main,${T} .loading .bar{pointer-events:none;}` +
    `${T} .loading .more{opacity:0;}` +
    `${T} .who .skn{display:inline-block;min-width:200px;min-height:20px;}` +
    `@media (max-width:1023px){${T} .res.open .side{opacity:0;}}` +
    `@media (max-width:1023px){` +
    `${T} .hdr{display:grid;grid-template-columns:44px minmax(0,1fr);grid-auto-columns:auto;gap:0 8px;align-items:start;margin:0 0 12px;}` +
    `${T} .head{display:contents;}` +
    `${T} .hb.bk1{grid-column:1;grid-row:1 / span 2;}` +
    `${T} .h1{grid-column:2;grid-row:1;line-height:26px;margin:0 0 -2px;}` +
    `${T} .pn{grid-column:3;grid-row:1 / span 2;}` +
    `${T} .who{grid-column:2;grid-row:2;margin:0;}` +
    `}` +
    `@media (max-width:359px){${T} .res-in{padding-left:16px;}${T} .side{display:none;}${T} .hn{font-size:24px;line-height:28px;}${T} .vt{font-size:20px;line-height:26px;}}` +
    // Desktop: the sidebar shell (3.2, 3.3).
    `@media (min-width:1024px){` +
    `${T} .gd-veil{background:linear-gradient(90deg,var(--gd-veil) 0,var(--gd-veil) calc(${GD_SIDE_START} + 40px + min(960px,100vw - ${GD_SIDE_CLEAR})),transparent calc(${GD_SIDE_START} + 320px + min(960px,100vw - ${GD_SIDE_CLEAR})));}` +
    `${T} .app{max-width:none;}` +
    `${T} .col{inset:24px 16px 0 ${GD_SIDE_START};}${gdSideMoveCss(`${T} .col`)}` +
    `${T} .head{gap:12px;}` +
    `${T} .h1{flex:none;font-size:48px;line-height:52px;letter-spacing:-.03em;}` +
    `${T} .pn{margin-top:4px;}` +
    `${T} .hb.bk1{display:none;}` +
    `${T} .bk2{display:flex;}` +
    `${T} .who{min-height:44px;margin:4px 0 0;gap:0 12px;font-size:16px;line-height:24px;}` +
    `${T} .who .nm{display:none;}` +
    `${T} .offl-in{padding:8px 0 0;}` +
    `${T} .deck{margin-top:12px;max-width:960px;display:grid;grid-template-columns:minmax(0,1fr) 360px;gap:0 16px;align-items:start;}` +
    `${T} .lc{display:block;grid-area:1/1;}` +
    `${T} .res{grid-area:1/2;position:sticky;top:0;}${T} .res-in{padding:24px;}` +
    `${T} .bar{margin-top:12px;bottom:0;}` +
    `${T} .bar-in{justify-content:space-between;}` +
    `${T} .bar .a-go{flex:0 1 300px;}` +
    `${T} .hero{display:block;min-height:0;}` +
    `${T} .hn{font-size:40px;line-height:44px;}` +
    `${T} .hsb{margin-top:4px;}` +
    `${T} .side,${T} .more{display:none;}` +
    `${T} .fold{grid-template-rows:1fr;opacity:1;visibility:visible;padding-right:0;}` +
    `${T} .hrow{margin:-8px -8px 0 0;}` +
    `${T} .row2.ask{margin-top:auto;padding-top:24px;}` +
    `${T} .vd{padding:20px;}` +
    `${T} .vt{font-size:28px;line-height:32px;}` +
    `${T} .s-row>.go{min-width:220px;}` +
    `${T} .strip{padding:0 8px 0 12px;}` +
    `}` +
    `@media (min-width:1024px) and (max-width:1279px){${T} .deck{grid-template-columns:minmax(0,1fr) 320px;}}` +
    // The phone dock leaves while the form is open and comes back with the verdict (5.23, 7.4, 7.6).
    gdDockAwayCss() +
    planDeckReasonCss(T) +
    // Reduced motion (7.10, shared 10.6): fades and cuts only, nothing left hidden.
    `${T}.rm *,${T}.rm *::before,${T}.rm *::after{transition-property:opacity,background-color,color,visibility!important;transition-duration:120ms!important;transition-delay:0s!important;animation:none!important;}` +
    `${T}.rm .bar.leave{transform:none;}`
  );
};
