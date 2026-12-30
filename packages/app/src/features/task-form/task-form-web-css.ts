import { cssBezier, GD_BEZIER, GD_BUTTON, GD_MS, gdFontFace, gdSpringCurve } from '@gymos/ui';
import { gdDockAwayCss } from '../../glass-deck/gd-dock/gd-dock-away-css';
import { gdBarClear, gdBarRest } from '../../glass-deck/gd-screen-scroll/gd-screen-scroll-web-css';

export const TASK_FORM_STYLE_HREF = 'gd-task-form';
export const TASK_FORM_OUT_MS = 180;

const FALLBACK = cssBezier(GD_BEZIER.controlFallback);

export const taskFormWebCss = (): string => {
  const T = '.gd-task';
  return (
    `${T}${T}{--sp-lay:${FALLBACK};--f-ui:${gdFontFace('ui', 400).fontFamily};--f-display:${gdFontFace('display', 650).fontFamily};` +
    `--wellbox:inset 0 2px 4px -1px var(--gd-well-sh),inset 0 -1px 0 var(--gd-well-lo),0 1px 0 var(--gd-well-lip);color:var(--gd-ink);font:400 16px/24px var(--f-ui);}` +
    `@supports (transition-timing-function:linear(0,1)){${T}${T}{--sp-lay:linear(${gdSpringCurve('layout').points.join(',')});}}` +
    `${T} *{box-sizing:border-box;}` +
    `${T} .sr{position:absolute;width:1px;height:1px;margin:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap;}` +
    `${T}.pg{position:absolute;inset:0;z-index:20;overflow:hidden;pointer-events:auto;outline:0;}` +
    `${T} .app{position:relative;z-index:1;width:100%;height:100%;max-width:520px;margin:0 auto;}` +
    `${T} .col{position:absolute;inset:calc(env(safe-area-inset-top,0px) + 12px) 16px 0;}` +
    `${T} .head{display:flex;flex-direction:row;align-items:center;gap:8px;min-height:52px;}` +
    `${T} .hb{flex:none;color:var(--gd-ink);}${T} .hb .gd-glass{box-shadow:none;}${T} .hb.off{opacity:${GD_BUTTON.disabledOpacity};}` +
    `${T} .tt{flex:1;min-width:0;margin:0;font:650 24px/28px var(--f-display);letter-spacing:-.02em;color:var(--gd-ink);}` +
    `${T} .head .tt{color:var(--gd-ink-sky);}` +
    `${T} .who{display:block;min-height:24px;margin:0 0 12px;font:650 14px/24px var(--f-ui);color:var(--gd-ink-sky);overflow-wrap:anywhere;}${T} .who .nt{margin-inline-start:4px;font-weight:400;}` +
    `${T} .deck{display:flex;flex-direction:column;gap:12px;}` +
    `${T} .bar{position:sticky;bottom:${gdBarRest('bar')};z-index:7;border-radius:26px;}` +
    `${T} .bar-in{display:flex;flex-direction:row;gap:8px;padding:8px;border-radius:26px;}` +
    `${T} .bar .a-no{flex:none;}${T} .bar .a-go{flex:1;min-width:0;}` +
    `${T} .scrim{position:fixed;inset:0;z-index:50;background:var(--gd-scrim);opacity:0;pointer-events:none;transition:opacity ${TASK_FORM_OUT_MS}ms;}` +
    `${T} .scrim.on{opacity:.45;pointer-events:auto;transition-duration:240ms;}` +
    `${T} .panel{--tx:40px;position:fixed;inset-block:24px;inset-inline-end:24px;z-index:51;width:480px;display:flex;flex-direction:column;opacity:0;pointer-events:none;transform:translateX(var(--tx));transition:transform ${TASK_FORM_OUT_MS}ms cubic-bezier(.5,0,.9,.4),opacity ${TASK_FORM_OUT_MS}ms;}` +
    `[dir=rtl] ${T} .panel{--tx:-40px;}` +
    `${T} .panel.on{opacity:1;pointer-events:auto;transform:none;transition:transform 400ms cubic-bezier(.16,1,.3,1),opacity 400ms cubic-bezier(.16,1,.3,1);}` +
    `${T} .pin{--p:32px;display:flex;flex-direction:column;flex:1;min-height:0;padding:var(--p);outline:0;}` +
    `${T} .shead{display:flex;flex-direction:row;align-items:center;gap:12px;margin-inline-end:-10px;}` +
    `${T} .hint{display:block;min-height:20px;margin:4px 0 16px;font:400 14px/20px var(--f-ui);color:var(--gd-ink2);overflow-wrap:anywhere;}` +
    `${T} .body{flex:1;min-height:0;margin:0 calc(var(--p)*-1);padding:0 var(--p) 28px;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:none;mask-image:linear-gradient(#000 calc(100% - 28px),transparent);}` +
    `${T} .body::-webkit-scrollbar{display:none;}` +
    `${T} .btns{display:flex;flex-direction:row;gap:8px;padding-top:8px;}` +
    `${T} .btns .a-no{flex:1 1 32px;min-width:0;}${T} .btns .a-go{flex:1 1 0;min-width:0;}` +
    `@media (max-width:1279px){${T} .panel{width:372px;}${T} .pin{--p:24px;}}` +
    `@keyframes gd-task-rise{from{opacity:0;transform:translateY(12px)}}` +
    `${T} .rise{animation:gd-task-rise 492ms var(--sp-lay) backwards;}${T} .rise.two{animation-delay:40ms;}` +
    `${T}.pg .main:not(:has(.alert)){padding-bottom:8px;}` +
    `${T} .x{display:grid;gap:8px;}${T} .x>*{min-width:0;}` +
    `${T} .main input,${T} .main .ah,${T} .main .ban,${T} .main .alert,${T} .main .pad{scroll-margin:24px 0 ${gdBarClear('bar')};}` +
    `${T} .fg{display:flex;flex-direction:row;flex-wrap:wrap;gap:8px;}${T} .fg>*{flex:1 1 128px;min-width:0;}` +
    `@media (min-width:1024px){${T} .fg.six>*{flex-basis:30%;}${T} .fg.six>:nth-child(n+4){flex-basis:40%;}}` +
    `${T} .day,${T} .gap,${T} .pad{display:block;}${T} .day{padding-bottom:8px;}${T} .gap{margin-top:8px;}${T} .slot .note{margin-top:8px;}` +
    `${T} .pad{padding:2px 0 14px;}` +
    `${T} .sub{display:block;margin:14px 0 6px;font:500 12px/16px var(--f-ui);color:var(--gd-ink2);}` +
    `${T} .hlp{display:block;margin:8px 0 0;padding:0 16px;font:400 12px/16px var(--f-ui);color:var(--gd-ink2);text-wrap:pretty;}` +
    `${T} .hlp.c4{margin-top:4px;}${T} .hlp.sev{display:flex;min-height:22px;flex-direction:row;align-items:flex-start;gap:6px;font:650 14px/20px var(--f-ui);color:var(--gd-flag);}${T} .hlp.sev .i{flex:none;margin-top:2px;}` +
    `${T} .hlp b{font-weight:650;color:var(--gd-ink);}` +
    `${T} .hlp.c{display:flex;margin-top:4px;flex-direction:row;gap:6px;font:500 14px/20px var(--f-ui);color:var(--gd-over);}${T} .hlp.c b{color:inherit;}` +
    `${T} .ic{display:flex;flex:none;margin-top:2px;}` +
    `${T} .alert,${T} .note{display:flex;flex-direction:row;gap:8px;border-radius:16px;padding:12px 16px;background:var(--gd-well);box-shadow:var(--wellbox);font:400 14px/20px var(--f-ui);text-wrap:pretty;}` +
    `${T} .alert{box-shadow:var(--wellbox),inset 0 0 0 1px color-mix(in srgb,var(--gd-flag) 62%,transparent);color:var(--gd-flag);}` +
    `${T} .alert b{display:block;font-weight:500;}${T} .alert span span{color:var(--gd-ink);}` +
    `${T} .ban{display:grid;gap:8px;}${T} .gd-well>.ban:not(:empty){margin-top:8px;}${T} .x>.ban:empty{display:none;}` +
    `${T} .bn{display:flex;flex-direction:row;gap:8px;border-radius:16px;padding:12px 16px;background:var(--gd-well);box-shadow:var(--wellbox),inset 0 0 0 1px color-mix(in srgb,var(--c) 62%,transparent);font:400 14px/20px var(--f-ui);color:var(--gd-ink);text-wrap:pretty;}` +
    `${T} .bn .ic,${T} .bn b{color:var(--c);}${T} .bn b{display:block;font-weight:650;}` +
    `${T} .lnk{position:relative;display:inline;margin:0;padding:0;border:0;border-radius:6px;background:none;font:inherit;font-weight:650;color:var(--gd-ink);text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:4px;cursor:pointer;}${T} .lnk::after{content:'';position:absolute;inset:-12px -8px;}` +
    `${T} .chw{display:block;border-radius:17px;transition:box-shadow ${GD_MS.move}ms;}${T} .chw.bad,${T} .gd-well.bad{box-shadow:var(--wellbox),inset 0 0 0 1px color-mix(in srgb,var(--gd-flag) 62%,transparent);}${T} .chw.bad{box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--gd-flag) 62%,transparent);}` +
    `${T} .err{display:flex;flex-direction:row;gap:6px;padding:4px 16px 0;font:500 14px/20px var(--f-ui);color:var(--gd-flag);}` +
    `${T} .gd-well>.hlp{padding:0;}${T} .gd-well>.err{padding-inline:0;}${T} .gd-well .vl.q{font-weight:400;color:var(--gd-ink2);}${T} .gd-well .vl.pv{margin-top:10px;font-size:14px;}` +
    `${T} .setr{display:flex;flex-direction:row;align-items:center;justify-content:space-between;gap:12px;min-height:60px;margin-top:8px;padding:8px 0;}` +
    `${T} .setr b{display:block;font:500 16px/20px var(--f-ui);}${T} .setr small{display:block;font:400 12px/16px var(--f-ui);color:var(--gd-ink2);}` +
    `${T} .setr .end{display:flex;flex:none;flex-direction:row;align-items:center;gap:4px;}` +
    `${T} .tb{min-height:44px;min-width:44px;padding:0 8px;border:0;border-radius:12px;background:none;font:650 14px/20px var(--f-ui);color:var(--gd-ink);text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:4px;cursor:pointer;}` +
    `${T} .chip{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 14px;border:0;border-radius:22px;font:500 14px/20px var(--f-ui);color:var(--gd-ink2);background:var(--gd-field);box-shadow:inset 0 0 0 1px var(--gd-rule);cursor:pointer;}` +
    `${T} .chips{display:flex;flex-direction:row;flex-wrap:wrap;gap:8px;padding:2px 0 4px;}` +
    `${T} .chips .chip{transition:background-color ${GD_MS.move}ms,color ${GD_MS.move}ms;}${T} .chips .chip .i{width:0;height:16px;opacity:0;transition:width 160ms ${FALLBACK},opacity ${GD_MS.move}ms linear;}` +
    `${T} .chip[aria-pressed=true]{background:var(--gd-lens);color:var(--gd-on-lens);font-weight:650;box-shadow:none;}` +
    `${T} .chips .chip[aria-pressed=true] .i,${T} .chips .chip.add .i{width:16px;opacity:1;}${T} .chip.add{color:var(--gd-ink);font-weight:650;}` +
    `${T} .chip.use{margin-top:8px;color:var(--gd-ink);font-weight:650;}` +
    `${T} .tb:focus-visible,${T} .chip:focus-visible,${T} .lnk:focus-visible{outline:2px solid var(--gd-focus);outline-offset:2px;}` +
    `${T} .note .ic{color:var(--gd-ink2);}` +
    `${T} .slot{display:grid;grid-template-rows:0fr;visibility:hidden;transition:grid-template-rows 492ms var(--sp-lay),visibility 0s 492ms;}` +
    `${T} .slot>*{min-height:0;overflow:hidden;}${T} .slot.on{grid-template-rows:1fr;visibility:visible;transition-delay:0s;}` +
    `@keyframes gd-task-drop{from{opacity:0;transform:translateY(-4px)}}` +
    `${T} .msg-in{animation:gd-task-drop ${GD_MS.move}ms ${cssBezier(GD_BEZIER.out)};}` +
    `@keyframes gd-task-breathe{to{opacity:.35}}` +
    `${T} .loading :is(.f,.dfld,.bf-est,.ah,.wh,.vl,.ends,.gd-stops,.gd-sl,.ch,.chw,.setr,.chip){color:transparent!important;border-color:transparent;border-radius:16px;background:var(--gd-field)!important;box-shadow:none!important;animation:gd-task-breathe 1.3s ease-in-out infinite alternate;}` +
    `${T} .loading .wh{width:96px;white-space:nowrap;overflow:hidden;border-radius:8px;}${T} .loading .ah{border-radius:12px;}` +
    `${T} .loading :is(.f,.dfld,.bf-est,.ah,.wh,.vl,.ends,.gd-stops,.gd-sl,.ch,.chw,.setr,.chip)>*,${T} .loading .gd-date .hlp,${T} .loading .gd-well>.hlp{visibility:hidden;}` +
    `@media (prefers-reduced-motion:reduce){${T} *{animation:none!important;}${T} .slot{transition:none;}` +
    `${T} .panel,${T} .panel.on{transform:none;transition:opacity ${GD_MS.reduced}ms;}${T} .scrim,${T} .scrim.on{transition-duration:${GD_MS.reduced}ms;}}` +
    gdDockAwayCss()
  );
};
