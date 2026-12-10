import { cssBezier, GD_BEZIER, GD_MS, gdFontFace, gdSpringCurve } from '@gymos/ui';

export const GD_ACCORDION_STYLE_HREF = 'gd-accordion';

const UI = gdFontFace('ui', 400).fontFamily;
const curve = (name: 'control' | 'layout') => `linear(${gdSpringCurve(name).points.join(',')})`;

/** Web: the accordion (shared 9.40) and the press every header takes (9.2). */
export const gdAccordionWebCss = (): string => {
  const A = '.gd-acc';
  const moves = (ui: string, lay: string) =>
    `${A} .ah{transition:transform ${GD_MS.release}ms ${ui},background-color ${GD_MS.fade}ms linear;}` +
    `${A} .ah:active{transform:scale(.96);transition-duration:${GD_MS.press}ms;transition-timing-function:ease-out;}` +
    `${A} .ah .turn{transition:transform ${GD_MS.ui}ms ${ui};}` +
    `${A} .ab{transition:grid-template-rows 492ms ${lay},opacity ${GD_MS.move}ms,visibility 0s 492ms;}` +
    `${A} .ai.on .ab{transition-delay:0s;}`;
  const fallback = cssBezier(GD_BEZIER.controlFallback);
  return (
    `${A} .ai+.ai{border-top:1px solid var(--gd-rule);}` +
    `${A} .ahw{margin:0;font:inherit;}` +
    `${A} .ah{display:flex;align-items:center;gap:12px;width:calc(100% + 16px);min-height:52px;padding:6px 8px;margin:0 -8px;border:0;border-radius:12px;background:none;text-align:start;color:var(--gd-ink);cursor:pointer;font:400 16px/24px ${UI};-webkit-user-select:none;user-select:none;}` +
    `${A} .ah .tx{flex:1;min-width:0;}` +
    `${A} .ah b{display:block;font:500 16px/20px ${UI};}` +
    `${A} .ah small{display:block;font:400 12px/16px ${UI};color:var(--gd-ink2);}` +
    `${A} .ah .turn{display:flex;color:var(--gd-ink2);}` +
    `${A} .ah[aria-expanded=true] .turn{transform:rotate(180deg);}` +
    `${A} .ah:focus-visible{outline:2px solid var(--gd-focus);outline-offset:-2px;}` +
    `@media (hover:hover){${A} .ah:hover{background:var(--gd-hover);}}` +
    `${A} .ab{display:grid;grid-template-rows:0fr;opacity:0;visibility:hidden;}` +
    `${A} .ab>*{min-height:0;overflow:hidden;}` +
    `${A} .ai.on .ab{grid-template-rows:1fr;opacity:1;visibility:visible;}` +
    `${A} .ab p{margin:0;padding:2px 0 14px;font:400 14px/20px ${UI};color:var(--gd-ink);max-width:70ch;text-wrap:pretty;}` +
    moves(fallback, fallback) +
    `@supports (transition-timing-function:linear(0,1)){${moves(curve('control'), curve('layout'))}}` +
    // Reduced motion (9.40, 7.8): no fold and no turn; the bodies and chevrons fade over 120 ms, nothing else runs.
    `${A}.rm *{transition:none!important;}` +
    `${A}.rm .ab,${A}.rm .ah .turn{transition:opacity ${GD_MS.reduced}ms!important;}` +
    `${A}.rm .ah:active{transform:none;opacity:.8;}`
  );
};
