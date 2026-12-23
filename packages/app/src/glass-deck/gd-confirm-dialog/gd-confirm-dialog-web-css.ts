import { cssBezier, GD_BEZIER, GD_BUTTON, GD_MS, gdFontFace } from '@gymos/ui';

export const GD_CONFIRM_DIALOG_STYLE_HREF = 'gd-confirm-dialog';
export const GD_CONFIRM_OUT_MS = 180;

export const gdConfirmDialogWebCss = (): string => {
  const A = '.gd-ask';
  const ui = gdFontFace('ui', 400).fontFamily;
  return (
    `${A}-s${A}-s{position:fixed;inset:0;z-index:60;background:var(--gd-scrim);opacity:0;pointer-events:none;transition:opacity ${GD_MS.move}ms;}` +
    `${A}-s${A}-s.on{opacity:1;pointer-events:auto;}` +
    `${A}${A}{position:fixed;inset:0;z-index:61;margin:auto;width:min(360px,calc(100% - 32px));height:fit-content;color:var(--gd-ink);opacity:0;pointer-events:none;transform:translateY(4%) scale(.96);transition:opacity ${GD_CONFIRM_OUT_MS}ms,transform ${GD_CONFIRM_OUT_MS}ms cubic-bezier(.5,0,.9,.4);}` +
    `${A}${A}.on{opacity:1;pointer-events:auto;transform:none;transition:opacity ${GD_MS.move}ms,transform ${GD_MS.card}ms ${cssBezier(GD_BEZIER.card)};}` +
    `${A}-in{padding:24px;outline:0;}` +
    `${A}-in h2{margin:0;font:650 22px/28px ${gdFontFace('display', 650).fontFamily};letter-spacing:-.02em;text-wrap:balance;}` +
    `${A}-in p{margin:6px 0 0;font:400 15px/22px ${ui};color:var(--gd-ink2);text-wrap:pretty;overflow-wrap:anywhere;}` +
    `${A}-b{display:flex;gap:8px;margin-top:20px;}` +
    `${A}-b button{box-sizing:border-box;flex:1 1 0;min-width:0;height:48px;padding:0;border:0;border-radius:14px;color:inherit;font:500 15px/24px ${ui};white-space:nowrap;cursor:pointer;touch-action:manipulation;transition:transform ${GD_MS.release}ms ${cssBezier(GD_BEZIER.controlFallback)};}` +
    `${A}-b button:active{transform:scale(.96);transition:transform ${GD_MS.press}ms ease-out;}` +
    `${A}-b button:focus-visible{outline:2px solid var(--gd-focus);outline-offset:2px;}` +
    `${A}-b .keep{padding:0 16px;background:var(--gd-field);box-shadow:inset 0 0 0 1px var(--gd-rule);}${A}-b .keep[aria-disabled=true]{opacity:${GD_BUTTON.disabledOpacity};cursor:default;transform:none;}` +
    `${A}-b .drop{background:var(--gd-flag);color:var(--gd-base);font-weight:650;}` +
    `${A}-b .gd-ask-go{background:var(--gd-lens);color:var(--gd-on-lens);font-weight:650;}` +
    `@media (prefers-reduced-motion:reduce){${A}${A},${A}${A}.on{transform:none;transition:opacity ${GD_MS.reduced}ms;}${A}-s${A}-s{transition-duration:${GD_MS.reduced}ms;}${A}-b button:active{transform:none;opacity:.8;}}`
  );
};
