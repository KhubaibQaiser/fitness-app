import { cssBezier, GD_BEZIER, gdFontFace, gdSpringCurve } from '@gymos/ui';

export const PLAN_LEAVE_MS = 180;

export const planDeckSaveCss = (): string => {
  const T = '.gd-pl';
  const ui = gdFontFace('ui', 400).fontFamily;
  const spring = `linear(${gdSpringCurve('layout').points.join(',')})`;
  return (
    `${T}${T}{--sp-bar:${cssBezier(GD_BEZIER.controlFallback)};}` +
    `@supports (transition-timing-function:linear(0,1)){${T}${T}{--sp-bar:${spring};}}` +
    `@keyframes gdpl-bar-in{from{opacity:0;transform:translateY(12px);}}@keyframes gdpl-bar-out{to{opacity:0;transform:translateY(12px);}}` +
    `${T} .bar6{position:sticky;bottom:12px;z-index:7;margin-top:12px;animation:gdpl-bar-in 492ms var(--sp-bar) backwards;}` +
    `${T} .bar6.out{pointer-events:none;animation:gdpl-bar-out ${PLAN_LEAVE_MS}ms ${cssBezier(GD_BEZIER.scriptIn)} forwards;}` +
    `${T}${T} .b6{display:flex;flex-direction:column;gap:8px;padding:8px;background:linear-gradient(180deg,var(--gd-sheen),transparent 42%),linear-gradient(var(--gd-g3),var(--gd-g3)),var(--gd-base);}` +
    `${T} .b6t{display:flex;flex-direction:row;align-items:flex-start;gap:8px;padding:4px 8px 0;font:500 14px/20px ${ui};color:var(--gd-ink);text-wrap:pretty;}` +
    `${T} .b6t.bad{color:var(--gd-flag);}` +
    `${T} .b6t small{display:block;font:400 13px/18px ${ui};color:var(--gd-ink2);}` +
    `${T} .b6m{flex:none;display:flex;margin-top:2px;}${T} .b6m.ov{color:var(--gd-over);}` +
    `${T} .b6t .dot5{flex:none;margin-top:7px;}` +
    `${T} .b6a{display:flex;flex-flow:row wrap;gap:8px;}` +
    `${T} .b6a .act{height:48px;border-radius:18px;font-size:15px;}${T} .b6a .quiet{flex:none;padding:0 20px;}${T} .b6a .a-go{flex:1;}` +
    `${T} .b6a .act[aria-disabled=true]{opacity:.4;}` +
    `${T}${T} .b6.ok{padding:10px 12px 14px;}` +
    `${T}.rm .bar6{animation:none;}@media (prefers-reduced-motion:reduce){${T} .bar6,${T} .bar6 .dot5{animation:none;}}` +
    `${T} .c-in:has(.bar6) :is(a,button):not(.bar6 *){scroll-margin-bottom:calc(var(--bar-h) + 24px);}` +
    `${T} .hold9>.meal{opacity:.45;}` +
    `${T} .note6{margin-top:8px;font:400 13px/20px ${ui};color:var(--gd-ink2);text-wrap:pretty;}` +
    `${T} .ref6{grid-column:1/-1;font:500 12px/16px ${ui};color:var(--gd-flag);}` +
    `${T} .it em[aria-busy=true],${T} .op .oh[aria-busy=true],${T} .tot[aria-busy=true],${T} .tools .lnk[aria-disabled=true],${T} .stp.wait button[aria-disabled=true],${T} .q5.wait,${T} .pick5 button[aria-disabled=true]{opacity:.45;}` +
    `${T}${T} .hold9 [aria-disabled=true]{opacity:1;}${T} .pick5 button[aria-disabled=true]{cursor:default;}` +
    `${T} .nf.nc6{align-items:flex-start;gap:0 6px;margin-top:8px;}${T} .well>.nf.nc6{padding:0;}${T} .nc6>:first-child{flex:none;margin-top:2px;}${T} .nc6>span{flex:1 1 0;}${T} .nc6 .lnk{flex-basis:100%;justify-content:flex-start;margin-left:18px;}` +
    `${T} .lv6 .act{height:56px;font-size:15px;}` +
    `@media (min-width:1024px){` +
    `${T} .bar6{bottom:24px;}${T} .c-in:has(.bar6) :is(a,button):not(.bar6 *){scroll-margin-bottom:calc(var(--bar-h) + 48px);}` +
    `${T}${T} .b6{flex-direction:row;align-items:center;justify-content:space-between;gap:16px;}` +
    `${T} .b6t{padding:0 12px;}${T} .b6a{flex:none;}${T} .b6a .act{height:56px;}${T} .b6a .a-go{flex:0 0 240px;}` +
    `${T}${T} .b6.ok{padding:18px 12px;}` +
    `}`
  );
};
