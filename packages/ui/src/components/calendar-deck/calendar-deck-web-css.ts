import { gdFontFace } from '../../glass-deck/font-family';
import { cssBezier, GD_BEZIER, GD_MS } from '../../glass-deck/gd-motion';
import { gdSpringCurve } from '../../glass-deck/gd-spring-curve';

export const CALENDAR_DECK_STYLE_HREF = 'gd-cal';

export const CAL_PICK_CLOSE_MS = 260;
export const CAL_SWAP_OUT_MS = 100;
export const CAL_CLOSE_MS = 180;

const linear = (name: 'control' | 'layout') => `linear(${gdSpringCurve(name).points.join(',')})`;
const FALLBACK = cssBezier(GD_BEZIER.controlFallback);
const WELL =
  'inset 0 2px 4px -1px var(--gd-well-sh),inset 0 -1px 0 var(--gd-well-lo),0 1px 0 var(--gd-well-lip)';
const KNOB = '0 1px 0 rgba(255,255,255,.3) inset,0 6px 14px -6px rgba(0,0,0,.45)';

export const calendarDeckWebCss = (): string => {
  const F = '.gd-date';
  const C = 'dialog.gd-cal';
  return [
    `${F},${C}{--cal-ui:${FALLBACK};--cal-lay:${FALLBACK};--cal-card:${cssBezier(GD_BEZIER.card)};--cal-out:${cssBezier(GD_BEZIER.out)};--cal-in:${cssBezier(GD_BEZIER.scriptIn)};` +
      `--cal-f:${gdFontFace('ui', 400).fontFamily};--cal-fd:${gdFontFace('display', 650).fontFamily};}`,
    `@supports (transition-timing-function:linear(0,1)){${F},${C}{--cal-ui:${linear('control')};--cal-lay:${linear('layout')};}}`,
    `${F} *,${C} *{box-sizing:border-box;}`,
    `${F} button,${C} button{margin:0;padding:0;border:0;background:none;font:inherit;color:inherit;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;}`,
    `${F} .i,${C} .i{display:block;flex:none;width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round;}`,
    `${F}{display:block;min-width:0;color:var(--gd-ink);font:400 16px/24px var(--cal-f);}`,
    `${F} .dfld{position:relative;display:block;width:100%;height:56px;border-radius:16px;background:var(--gd-well);box-shadow:${WELL};text-align:start;transition:background-color ${GD_MS.move}ms,box-shadow ${GD_MS.move}ms;}`,
    `${F} .lb{position:absolute;inset-inline-start:16px;top:8px;display:flex;gap:3px;font:500 12px/16px var(--cal-f);color:var(--gd-ink2);pointer-events:none;transition:color ${GD_MS.fade}ms linear;}`,
    `${F} .req{font-style:normal;font-weight:600;color:var(--gd-flag);}`,
    `${F} .val{position:absolute;inset-inline:16px 52px;top:26px;font:400 16px/24px var(--cal-f);font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}`,
    `${F} .dfld>.i{position:absolute;inset-inline-end:16px;top:18px;color:var(--gd-ink2);}`,
    `${F} .dfld:focus-visible,${F} .dfld[aria-expanded=true]{background:var(--gd-field);outline:2px solid var(--gd-focus);outline-offset:-2px;}`,
    `${F} .dfld:focus-visible .lb,${F} .dfld[aria-expanded=true] .lb{color:var(--gd-ink);}`,
    `${F}.bad .dfld{box-shadow:inset 0 0 0 1px var(--gd-error-edge),${WELL};}`,
    `${F} .hlp{margin:0;padding:4px 16px 0;font:400 12px/16px var(--cal-f);color:var(--gd-ink2);}`,
    `${F} .msg{display:flex;gap:6px;margin:0;padding:4px 16px 0;font:500 14px/20px var(--cal-f);color:var(--gd-flag);animation:gd-cal-msg ${GD_MS.move}ms;}`,
    `${F} .msg .i{width:16px;height:16px;margin-top:2px;stroke-width:2.2;}`,
    `@keyframes gd-cal-msg{from{opacity:0;transform:translateY(-4px)}}`,
    `${F}.rm .msg{animation:none;}`,
    `${C}{position:fixed;margin:0;border:0;max-width:none;max-height:none;overflow:visible;color:var(--gd-ink);font:400 16px/24px var(--cal-f);opacity:0;}`,
    `${C}:focus{outline:none;}`,
    `${C}::backdrop{background:transparent;}`,
    `${C}.sheet{inset:auto 8px calc(env(safe-area-inset-bottom,0px) + 8px);width:auto;max-width:504px;margin-inline:auto;max-height:calc(100% - env(safe-area-inset-top,0px) - 32px);overflow:auto;border-radius:32px;padding:16px 24px 24px;` +
      `transform:translateY(56px);transition:transform ${CAL_CLOSE_MS}ms var(--cal-in),opacity ${CAL_CLOSE_MS}ms;}`,
    `${C}.sheet.on{transform:none;opacity:1;transition:transform 400ms var(--cal-out),opacity ${GD_MS.move}ms;}`,
    `${C}.sheet::backdrop{background:var(--gd-scrim);opacity:0;transition:opacity ${GD_MS.move}ms;}`,
    `${C}.sheet.on::backdrop{opacity:1;}`,
    `${C}.pop{width:340px;border-radius:28px;padding:16px;transform-origin:24px 0;transform:translateY(-8px) scale(.98);transition:transform ${CAL_CLOSE_MS}ms var(--cal-in),opacity ${CAL_CLOSE_MS}ms;}`,
    `${C}.pop.up{transform-origin:24px 100%;}`,
    `${C}.pop.on{transform:none;opacity:1;transition:transform ${GD_MS.card}ms var(--cal-card),opacity ${GD_MS.move}ms;}`,
    `${C}.rm,${C}.rm.on{transform:none;transition:opacity ${GD_MS.reduced}ms linear;}`,
    `${C} .shead{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 4px;margin-inline-end:-10px;}`,
    `${C} .shead h2{margin:0;font:650 24px/28px var(--cal-fd);letter-spacing:-.02em;}`,
    `${C} .xb{flex:none;display:grid;place-items:center;width:44px;height:44px;border-radius:50%;color:var(--gd-ink);}`,
    `${C} [data-press]{transition:transform ${GD_MS.release}ms var(--cal-ui),opacity ${GD_MS.move}ms;-webkit-user-select:none;user-select:none;}`,
    `${C} [data-press]:active{transform:scale(.96);transition-duration:${GD_MS.press}ms;transition-timing-function:ease-out;}`,
    `${C}.rm [data-press]:active{transform:none;opacity:.8;}`,
    `${C} .chead{display:flex;align-items:center;gap:4px;margin:0 -4px 4px;}`,
    `${C} .mid{flex:1;display:flex;justify-content:center;gap:6px;min-width:0;}`,
    `${C} .nav{flex:none;display:grid;place-items:center;width:44px;height:44px;border-radius:50%;color:var(--gd-ink);}`,
    `${C} .nav[aria-disabled=true]{opacity:.35;cursor:default;}`,
    `${C} .pill{position:relative;display:inline-flex;align-items:center;gap:4px;height:36px;padding:0 8px 0 14px;padding-inline:14px 8px;border-radius:14px;font:650 15px/20px var(--cal-f);background:var(--gd-field);box-shadow:inset 0 0 0 1px var(--gd-rule);white-space:nowrap;}`,
    `${C} .pill::after{content:"";position:absolute;inset:-4px 0;}`,
    `${C} .pill .i{width:16px;height:16px;stroke-width:2.2;color:var(--gd-ink2);transition:transform ${GD_MS.ui}ms var(--cal-ui);}`,
    `${C} .pill[aria-pressed=true]{background:var(--gd-lens);color:var(--gd-on-lens);box-shadow:none;}`,
    `${C} .pill[aria-pressed=true] .i{color:var(--gd-on-lens);transform:rotate(180deg);}`,
    `@media (hover:hover){${C} .nav:not([aria-disabled=true]):hover,${C} .xb:hover{background:var(--gd-hover);}}`,
    `${C} :focus-visible{outline:2px solid var(--gd-focus);outline-offset:2px;}`,
    `${C} .cbody{position:relative;height:286px;}`,
    `${C} .sr{position:absolute;width:1px;height:1px;margin:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap;}`,
    `${C} .view{height:100%;}`,
    `${C} .out-1{animation:gd-cal-out1 ${CAL_SWAP_OUT_MS}ms linear forwards;}`,
    `${C} .out--1{animation:gd-cal-out0 ${CAL_SWAP_OUT_MS}ms linear forwards;}`,
    `${C} .out-0{animation:gd-cal-outv ${CAL_SWAP_OUT_MS}ms linear forwards;}`,
    `${C} .in-1{animation:gd-cal-in1 492ms var(--cal-lay) backwards;}`,
    `${C} .in--1{animation:gd-cal-in0 492ms var(--cal-lay) backwards;}`,
    `${C} .in-0{animation:gd-cal-inv 492ms var(--cal-lay) backwards;}`,
    `${C} .in-fade{animation:gd-cal-fade ${GD_MS.reduced}ms linear backwards;}`,
    `@keyframes gd-cal-out1{to{opacity:0;transform:translateX(-16px)}}`,
    `@keyframes gd-cal-out0{to{opacity:0;transform:translateX(16px)}}`,
    `@keyframes gd-cal-outv{to{opacity:0;transform:scale(.98)}}`,
    `@keyframes gd-cal-in1{from{opacity:0;transform:translateX(16px)}}`,
    `@keyframes gd-cal-in0{from{opacity:0;transform:translateX(-16px)}}`,
    `@keyframes gd-cal-inv{from{opacity:0;transform:scale(.98)}}`,
    `@keyframes gd-cal-fade{from{opacity:0}}`,
    `${C} .wk{display:grid;grid-template-columns:repeat(7,1fr);height:22px;font:500 12px/16px var(--cal-f);color:var(--gd-ink2);text-align:center;}`,
    `${C} .days{position:relative;display:grid;grid-template-columns:repeat(7,1fr);grid-auto-rows:44px;}`,
    `${C} .d{position:relative;display:grid;place-items:center;height:44px;font:500 15px/20px var(--cal-f);font-variant-numeric:tabular-nums;border-radius:22px;}`,
    `${C} .d span{position:relative;z-index:1;display:grid;place-items:center;width:40px;height:40px;border-radius:50%;transition:color ${GD_MS.fade}ms linear,background-color ${GD_MS.move}ms;}`,
    `${C} .d.today span{box-shadow:inset 0 0 0 1.5px var(--gd-ink);}`,
    `${C} .d.sel span{color:var(--gd-on-lens);font-weight:650;}`,
    `${C} .d.sel.today span{box-shadow:inset 0 0 0 1.5px var(--gd-on-lens),0 0 0 1.5px var(--gd-lens);}`,
    `${C} .d[aria-disabled=true]{color:var(--gd-ink2);cursor:default;}`,
    `${C} .d[aria-disabled=true] span{opacity:.5;}`,
    `${C} .d:focus-visible{outline:0;}`,
    `${C} .d:focus-visible span{outline:2px solid var(--gd-focus);outline-offset:2px;}`,
    `@media (hover:hover){${C} .d:not([aria-disabled=true]):not(.sel):hover span{background:var(--gd-hover);}}`,
    `${C} .disc{position:absolute;left:0;top:0;width:40px;height:40px;border-radius:50%;background:var(--gd-lens);box-shadow:${KNOB};pointer-events:none;opacity:0;transition:transform ${GD_MS.ui}ms var(--cal-ui),opacity ${GD_MS.move}ms;}`,
    `${C} .disc.no-t{transition:none;}`,
    `${C}.rm .disc{transition:opacity ${GD_MS.reduced}ms linear;}`,
    `${C} .grid4{display:grid;grid-template-columns:repeat(4,1fr);gap:8px 6px;align-content:center;height:100%;}`,
    `${C} .yscroll{height:100%;overflow:hidden auto;scrollbar-width:thin;scrollbar-color:var(--gd-rule) transparent;overscroll-behavior:contain;` +
      `-webkit-mask:linear-gradient(transparent,#000 20px,#000 calc(100% - 20px),transparent);mask:linear-gradient(transparent,#000 20px,#000 calc(100% - 20px),transparent);}`,
    `${C} .yscroll .grid4{height:auto;padding:14px 0;}`,
    `${C} .c{position:relative;height:44px;border-radius:14px;font:500 15px/20px var(--cal-f);font-variant-numeric:tabular-nums;transition:background-color ${GD_MS.move}ms,color ${GD_MS.fade}ms linear;}`,
    `${C} .c.sel{background:var(--gd-lens);color:var(--gd-on-lens);font-weight:650;box-shadow:${KNOB};}`,
    `${C} .c.now:not(.sel){box-shadow:inset 0 0 0 1.5px var(--gd-ink);}`,
    `${C} .c[aria-disabled=true]{color:var(--gd-ink2);opacity:.5;cursor:default;}`,
    `@media (hover:hover){${C} .c:not([aria-disabled=true]):not(.sel):hover{background:var(--gd-hover);}}`,
    `${C}:dir(rtl) .nav .i{transform:scaleX(-1);}`,
  ].join('');
};
