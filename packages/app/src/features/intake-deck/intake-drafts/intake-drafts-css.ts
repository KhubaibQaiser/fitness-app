import { cssBezier, GD_BEZIER, GD_MS, gdFontFace, gdSpringCurve } from '@gymos/ui';

export const INTAKE_DRAFTS_STYLE_HREF = 'gd-intake-drafts';

export const intakeDraftsCss = (): string => {
  const T = '.gd-drafts';
  const font = (weight: 400 | 500 | 650) => gdFontFace('ui', weight).fontFamily;
  const press = `transform ${GD_MS.release}ms`;
  return (
    `${T}{display:flex;flex-direction:column;flex:1 0 auto;margin-top:12px;outline:none;color:var(--gd-ink);}` +
    `${T} *{box-sizing:border-box;}` +
    `${T} .dr{display:flex;align-items:center;gap:12px;width:100%;min-height:52px;padding:6px 12px;border:0;border-radius:16px;background:none;color:inherit;cursor:pointer;text-align:left;font:500 16px/20px ${font(500)};` +
    `touch-action:manipulation;-webkit-user-select:none;user-select:none;transition:${press} ${cssBezier(GD_BEZIER.controlFallback)};}` +
    `@supports (transition-timing-function:linear(0,1)){${T} .dr{transition-timing-function:linear(${gdSpringCurve('control').points.join(',')});}}` +
    `${T} .dr:active{transition-duration:80ms;transition-timing-function:ease-out;transform:scale(.96);}` +
    `${T} .dr:focus-visible{outline:2px solid var(--gd-focus);outline-offset:-3px;}` +
    `@media (hover:hover){${T} .dr:hover{background:var(--gd-hover);}}` +
    `${T} .dn{flex:1;min-width:0;}` +
    `${T} .dn b{display:block;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}` +
    `${T} .dn small{display:block;font-size:12px;line-height:16px;color:var(--gd-ink2);}` +
    `${T} .dc{flex:none;font:650 14px/20px ${font(650)};}` +
    `${T} .i{display:block;flex:none;}` +
    `${T} .note{margin:0;padding:12px;font:400 14px/20px ${font(400)};color:var(--gd-ink2);}` +
    `${T} .again{padding:0;border:0;background:none;color:var(--gd-ink);cursor:pointer;font:650 14px/20px ${font(650)};text-decoration:underline;text-underline-offset:4px;}` +
    `${T} .go{display:flex;margin-top:auto;padding-top:24px;}` +
    `${T}.rm .dr{transition:none;}${T}.rm .dr:active{transform:none;opacity:.8;}`
  );
};
