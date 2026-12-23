import { cssBezier, GD_BEZIER, GD_MS, gdSpringCurve } from '@gymos/ui';

export const GD_STOPS_STYLE_HREF = 'gd-stops';

export const gdStopsWebCss = (): string => {
  const S = '.gd-stops';
  const moves = (ease: string) =>
    `${S} .fill{transition:width ${GD_MS.ui}ms ${ease},opacity ${GD_MS.move}ms;}` +
    `${S} .knob{transition:left ${GD_MS.ui}ms ${ease},scale ${GD_MS.release}ms ${ease},opacity ${GD_MS.fade}ms linear;}` +
    `${S} button::before{transition:opacity ${GD_MS.fade}ms linear,scale ${GD_MS.release}ms ${ease};}`;
  return (
    `${S}{position:relative;display:block;height:44px;margin-top:2px;}` +
    `${S} .rail{position:absolute;left:22px;right:22px;top:19px;height:6px;border-radius:3px;background:var(--gd-well);box-shadow:inset 0 2px 4px -1px var(--gd-well-sh),inset 0 -1px 0 var(--gd-well-lo),0 1px 0 var(--gd-well-lip),inset 0 0 0 1px var(--gd-rule);}` +
    `${S} .fill{position:absolute;left:0;top:0;bottom:0;width:calc(var(--v,0)*100%);border-radius:3px;background:var(--gd-lens);}` +
    `${S} .stops{position:absolute;inset:0;display:flex;flex-direction:row;justify-content:space-between;}` +
    `${S} button{position:relative;width:44px;height:44px;padding:0;border:0;border-radius:50%;display:grid;place-items:center;background:none;cursor:pointer;}` +
    `${S} button::before{content:"";width:8px;height:8px;border-radius:50%;background:var(--gd-ink2);box-shadow:0 0 0 2px var(--gd-g2f);}` +
    `${S} button[aria-checked=true]::before{opacity:0;}` +
    `@media (hover:hover){${S} button:hover::before{scale:1.4;}}` +
    `${S} button:focus-visible{outline:2px solid var(--gd-focus);outline-offset:-4px;}` +
    `${S} .knob{position:absolute;top:8px;left:calc(8px + var(--v,0)*(100% - 44px));width:28px;height:28px;border-radius:50%;background:var(--gd-lens);box-shadow:0 1px 0 rgba(255,255,255,.3) inset,0 6px 14px -6px rgba(0,0,0,.45);pointer-events:none;}` +
    `${S} .knob::after{content:"";position:absolute;inset:11px;border-radius:50%;background:var(--gd-on-lens);}` +
    `${S}.unset .knob{opacity:0;scale:.5;}${S}.unset .fill{opacity:0;}` +
    `${S}:has(button:active) .knob{scale:1.14;}` +
    moves(cssBezier(GD_BEZIER.controlFallback)) +
    `@supports (transition-timing-function:linear(0,1)){${moves(`linear(${gdSpringCurve('control').points.join(',')})`)}}` +
    `@media (prefers-reduced-motion:reduce){${S} *,${S} button::before{transition:none!important;}}`
  );
};
