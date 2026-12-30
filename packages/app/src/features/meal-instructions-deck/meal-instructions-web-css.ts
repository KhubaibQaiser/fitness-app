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
import { gdBarClear, gdBarRest } from '../../glass-deck/gd-screen-scroll/gd-screen-scroll-web-css';

export const MEAL_INSTRUCTIONS_STYLE_HREF = 'gd-meal';

export const mealInstructionsWebCss = (): string => {
  const T = '.gd-meal';
  const LIST = `${T} .ta .eti-editor`;
  return (
    `${T}${T}{--t-move:${GD_MS.move}ms;--t-lay:492ms;--sp-lay:${cssBezier(GD_BEZIER.controlFallback)};` +
    `--f-ui:${gdFontFace('ui', 400).fontFamily};--f-display:${gdFontFace('display', 650).fontFamily};` +
    `--wellbox:inset 0 2px 4px -1px var(--gd-well-sh),inset 0 -1px 0 var(--gd-well-lo),0 1px 0 var(--gd-well-lip);` +
    `--safe-t:env(safe-area-inset-top,0px);--safe-b:env(safe-area-inset-bottom,0px);` +
    `position:absolute;inset:0;overflow:hidden;color:var(--gd-ink);font:400 16px/24px var(--f-ui);}` +
    `@supports (transition-timing-function:linear(0,1)){${T}${T}{--sp-lay:linear(${gdSpringCurve('layout').points.join(',')});}}` +
    `${T} *{box-sizing:border-box;}${T} p,${T} h1{margin:0;}` +
    `${T} .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;}` +
    `${T} [role=button]:focus-visible,${T} button:focus-visible{outline:2px solid var(--gd-focus);outline-offset:-3px;}` +
    `${T} .app{position:relative;z-index:1;width:100%;height:100%;max-width:520px;margin:0 auto;}` +
    `${T} .col{position:absolute;inset:calc(var(--safe-t) + 12px) 16px 0;display:flex;flex-direction:column;}` +
    `${T} .col.fail{bottom:auto;z-index:1;}` +
    `${T} .head{display:flex;flex-direction:row;align-items:center;gap:8px;min-height:52px;}` +
    `${T} h1{flex:1;min-width:0;font:650 24px/28px var(--f-display);letter-spacing:-.02em;color:var(--gd-ink-sky);}` +
    `${T} h1:focus{outline:0;}` +
    `${T} .bk1,${T} .bk2{flex:none;color:var(--gd-ink);}${T} .bk2{display:none;}` +
    `${T} .bk1 .gd-glass,${T} .bk2 .gd-glass{box-shadow:none;}` +
    `${T} .bkn{font:500 15px/20px var(--f-ui);color:var(--gd-ink);}` +
    `${T} .whor{display:flex;flex-direction:row;align-items:center;justify-content:space-between;gap:12px;min-height:24px;margin-bottom:12px;}` +
    `${T} .who{min-height:24px;display:flex;align-items:center;font:400 14px/20px var(--f-ui);color:var(--gd-ink-sky);}` +
    `${T} .savec{flex:none;display:flex;flex-direction:row;align-items:center;gap:6px;min-height:20px;font:500 13px/20px var(--f-ui);color:var(--gd-ink-sky);white-space:nowrap;}` +
    `${T} .savec.bad{color:var(--gd-flag);}` +
    `${T} .dot{width:6px;height:6px;border-radius:50%;background:currentColor;animation:gd-meal-breathe .6s ease-in-out infinite alternate;}` +
    `@keyframes gd-meal-breathe{to{opacity:.35}}` +
    `${T} .deck{display:flex;flex-direction:column;gap:12px;}` +
    `${T} .pane-in{display:grid;gap:8px;padding:12px;border-radius:28px;}${T} .pane-in>*{min-width:0;}` +
    `@keyframes gd-meal-rise{from{opacity:0;transform:translateY(12px)}}` +
    `${T} .rise .pane,${T} .rise .bar{animation:gd-meal-rise var(--t-lay) var(--sp-lay) backwards;}${T} .rise .bar{animation-delay:40ms;}` +
    `${T} .lbl,${T} .ta{display:block;}${T} .lbl{font:400 16px/24px var(--f-ui);}${T} .lbl span{color:var(--gd-ink);}` +
    `${T} .rt{border-radius:16px;background:var(--gd-field);box-shadow:inset 0 0 0 1px var(--gd-rule);overflow:hidden;}` +
    `${T} .rt:focus-within{box-shadow:inset 0 0 0 2px var(--gd-focus);}${T} .rt.bad{box-shadow:inset 0 0 0 1.5px var(--gd-flag);}` +
    `${T} .rtb{display:flex;flex-direction:row;gap:4px;padding:4px;box-shadow:inset 0 -1px 0 var(--gd-rule);}` +
    `${T} .rtt{width:44px;height:40px;padding:0;border:0;border-radius:12px;display:grid;place-items:center;background:none;cursor:pointer;touch-action:manipulation;font:400 16px/24px var(--f-ui);color:var(--gd-ink2);}` +
    `${T} .rtt b{font-weight:650;}${T} .rtt em{font-style:italic;font-family:Georgia,serif;}${T} .rtt.hx{font:650 15px/24px var(--f-display);}` +
    `${T} .rtt[aria-pressed=true]{background:var(--gd-thumb);color:var(--gd-ink);box-shadow:inset 0 0 0 1px var(--gd-edge);}` +
    `@media (hover:hover){${T} .rtt:hover{color:var(--gd-ink);}}` +
    `${T} .ta{min-height:200px;max-height:360px;overflow:auto;}` +
    `${T} .ta .tiptap{min-height:200px;padding:12px 16px;font:400 16px/24px var(--f-ui);color:var(--gd-ink);overflow-wrap:anywhere;outline:0;}` +
    `${T} .ta b{font-weight:650;}` +
    `${LIST} h3{margin:4px 0;font:650 18px/24px var(--f-display);letter-spacing:-.01em;color:var(--gd-ink2);}` +
    `${LIST} ul{margin:0;padding-left:24px;list-style:disc;}${LIST} ul>li{display:list-item;}${LIST} ul>li::before{content:none;}` +
    `${T} .fe{min-height:16px;margin-top:6px;font:500 13px/16px var(--f-ui);color:var(--gd-flag);}` +
    `${T} .cnt{padding:4px 16px 0;font:400 12px/16px var(--f-ui);color:var(--gd-ink2);}${T} .cnt:empty{display:none;}` +
    `${T} .cnt.over{color:var(--gd-flag);font-weight:500;}` +
    `${T} .hlp{margin-top:8px;min-height:16px;font:400 12px/16px var(--f-ui);color:var(--gd-ink2);text-wrap:pretty;}` +
    `${T} .ban{display:grid;gap:8px;}${T} .ban:empty{display:none;}${T} .after.none{display:none;}` +
    `${T} .app [data-gd-scroll][data-gd-scroll]{scroll-padding-bottom:0;}` +
    `${T} .after{scroll-margin:24px 0 ${gdBarClear('dock-bar')};}${T} .after .msg{margin-top:8px;}` +
    `${T} .msg{display:flex;flex-direction:row;gap:8px;border-radius:16px;padding:12px 16px;background:var(--gd-well);box-shadow:var(--wellbox);font:400 14px/20px var(--f-ui);text-wrap:pretty;}` +
    `${T} .msg .ic{display:flex;flex:none;margin-top:2px;color:var(--gd-flag);}` +
    `${T} .msg b{display:block;font-weight:650;color:var(--gd-flag);}${T} .msg.alert b{font-weight:500;}` +
    `${T} .msg.banner,${T} .msg.alert{box-shadow:var(--wellbox),inset 0 0 0 1px color-mix(in srgb,var(--gd-flag) 62%,transparent);}` +
    `${T} .msg.banner{animation:gd-meal-drop var(--t-move) ${cssBezier(GD_BEZIER.out)};}` +
    `@keyframes gd-meal-drop{from{opacity:0;transform:translateY(-4px)}}` +
    `${T} .msg.note{gap:10px;}${T} .msg.note .ic{color:var(--gd-over);}` +
    `${T} .sk{background:var(--gd-field);animation:gd-meal-breathe 1.3s ease-in-out infinite alternate;}` +
    `${T} .sk.lb{width:120px;height:20px;margin-bottom:8px;border-radius:8px;}${T} .sk.bx{height:228px;border-radius:16px;}` +
    `${T} .bar{position:sticky;bottom:${gdBarRest('dock-bar')};z-index:7;border-radius:26px;}` +
    `${T} .bar-in{display:flex;flex-direction:row;gap:8px;padding:8px;border-radius:26px;}` +
    `${T} .a-qb{flex:none;}${T} .a-go{flex:1;min-width:0;}` +
    `@media (min-width:1024px){` +
    `${T} .gd-veil{background:linear-gradient(90deg,var(--gd-veil) 0,var(--gd-veil) calc(${GD_SIDE_START} + 40px + min(960px,100vw - ${GD_SIDE_CLEAR})),transparent calc(${GD_SIDE_START} + 320px + min(960px,100vw - ${GD_SIDE_CLEAR})));}` +
    `${T} .app{max-width:none;}` +
    `${T} .col{inset:24px 16px 0 ${GD_SIDE_START};}${T} .col.fail{bottom:auto;}${gdSideMoveCss(`${T} .col`)}` +
    `${T} .head{gap:12px;}${T} h1{flex:none;font-size:48px;line-height:52px;letter-spacing:-.03em;}` +
    `${T} .bk1{display:none;}${T} .bk2{display:block;}` +
    `${T} .whor{max-width:664px;margin:0;}${T} .who{font-size:16px;line-height:24px;}` +
    `${T} .deck{margin-top:16px;max-width:664px;}` +
    `${T} .after{scroll-margin-bottom:100px;}` +
    `${T} .bar{bottom:24px;}${T} .bar-in{justify-content:space-between;}${T} .a-go{flex:0 1 300px;}` +
    `}` +
    `${T}.rm *,${T}.rm *::before,${T}.rm *::after{transition-duration:120ms!important;animation:none!important;}`
  );
};
