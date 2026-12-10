import { cssBezier, GD_BEZIER, GD_MS, gdSpringCurve } from '@gymos/ui';

export const GD_SLIDER_STYLE_HREF = 'gd-slider';

const spring = `linear(${gdSpringCurve('control').points.join(',')})`;
const fallback = cssBezier(GD_BEZIER.controlFallback);

/** Web: the labelled slider (shared 9.35), reading the `--gd-*` tokens of the glass it sits in. */
export const gdSliderWebCss = (): string => {
  const S = '.gd-sl';
  const rules = (ease: string) =>
    `${S}.glide .knob{transition:left ${GD_MS.ui}ms ${ease},right ${GD_MS.ui}ms ${ease},inset-inline-start ${GD_MS.ui}ms ${ease},scale ${GD_MS.release}ms ${ease};}` +
    `${S}.glide .fill{transition:left ${GD_MS.ui}ms ${ease},right ${GD_MS.ui}ms ${ease},inset-inline-start ${GD_MS.ui}ms ${ease},inset-inline-end ${GD_MS.ui}ms ${ease};}` +
    `${S} .knob{transition:scale ${GD_MS.release}ms ${ease};}`;
  return (
    `${S}{position:relative;height:44px;touch-action:pan-y;transition:opacity ${GD_MS.move}ms;}` +
    `${S} .rail{position:absolute;left:14px;right:14px;top:19px;height:6px;border-radius:3px;background:var(--gd-well);` +
    `box-shadow:inset 0 2px 4px -1px var(--gd-well-sh),inset 0 -1px 0 var(--gd-well-lo),0 1px 0 var(--gd-well-lip),inset 0 0 0 1px var(--gd-rule);}` +
    `${S} .fill{position:absolute;top:0;bottom:0;border-radius:3px;background:var(--gd-lens);}` +
    `${S} .tks{position:absolute;left:14px;right:14px;top:0;height:0;}` +
    `${S} .tk{position:absolute;top:10px;width:2px;height:6px;margin-left:-1px;border-radius:1px;background:var(--gd-ink2);}` +
    `${S} .tk.fl{top:28px;background:var(--gd-flag);}` +
    `${S} .knob{position:absolute;top:8px;width:28px;height:28px;border-radius:50%;background:var(--gd-lens);` +
    `box-shadow:0 1px 0 rgba(255,255,255,.3) inset,0 6px 14px -6px rgba(0,0,0,.45);pointer-events:none;}` +
    `${S} .knob::after{content:"";position:absolute;inset:11px;border-radius:50%;background:var(--gd-on-lens);}` +
    `${S} input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:grab;-webkit-appearance:none;appearance:none;background:none;}` +
    `${S} input::-webkit-slider-thumb{-webkit-appearance:none;width:28px;height:44px;}` +
    `${S} input::-moz-range-thumb{width:28px;height:44px;border:0;}` +
    `${S} input:active{cursor:grabbing;}` +
    `${S}:has(input:active) .knob{scale:1.14;}` +
    `${S}:has(input:focus-visible) .knob{outline:2px solid var(--gd-focus);outline-offset:3px;}` +
    `${S}.off{opacity:.4;pointer-events:none;}` +
    rules(fallback) +
    `@supports (transition-timing-function:linear(0,1)){${rules(spring)}}` +
    // Reduced motion (10.6): no glide, no grow.
    `${S}.rm .knob,${S}.rm .fill{transition:none!important;}${S}.rm:has(input:active) .knob{scale:1;}`
  );
};
