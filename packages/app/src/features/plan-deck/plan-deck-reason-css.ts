import { cssBezier, GD_BEZIER, GD_MS } from '@gymos/ui';

export const reasonCssParts = (root: string, at: string) => ({
  reset: `${at} :where(button.rnd,button.op,button.lnk,button.act,button.vr){all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent;}`,
  ring: `${at} :focus-visible{outline:2px solid var(--gd-focus);outline-offset:-3px;}`,
  button:
    `${at} .act{height:56px;border-radius:16px;display:flex;align-items:center;justify-content:center;gap:8px;font:500 16px/24px var(--f-ui);white-space:nowrap;padding:0 16px;color:var(--gd-ink);` +
    `transition:transform ${GD_MS.release}ms ${cssBezier(GD_BEZIER.controlFallback)};}` +
    `${at} .act:active{transform:scale(.96);transition-duration:${GD_MS.press}ms;transition-timing-function:ease-out;}` +
    `${at} .act:focus-visible{outline-offset:-4px;}` +
    `${at} .quiet{background:var(--gd-field);box-shadow:inset 0 0 0 1px var(--gd-rule);}`,
  field:
    `${at} .fl{display:block;margin-bottom:6px;font:500 13px/16px var(--f-ui);color:var(--gd-ink2);}` +
    `${at} .req{font-style:normal;font-size:12px;color:var(--gd-ink2);margin-inline-start:6px;}` +
    `${at} .fld,${at} .ta{display:block;width:100%;border:0;border-radius:16px;background:var(--gd-field);box-shadow:inset 0 0 0 1px var(--gd-rule);font:400 16px/24px var(--f-ui);color:var(--gd-ink);outline:0;}` +
    `${at} .fld{height:52px;padding:0 16px;}${at} .ta{min-height:88px;padding:12px 16px;resize:none;}` +
    `${at} .fld:focus-visible,${at} .ta:focus-visible{box-shadow:inset 0 0 0 2px var(--gd-focus);}` +
    `${at} .fld::placeholder,${at} .ta::placeholder{color:var(--gd-placeholder);}`,
  error: `${at} .fe{min-height:16px;margin-top:6px;font:500 13px/16px var(--f-ui);color:var(--gd-flag);}`,
  sheet:
    `.gd-pls{display:flex;flex-direction:column;flex:1 1 auto;min-height:0;}` +
    `.gd-pls *{box-sizing:border-box;}.gd-pls ul{margin:0;padding:0;list-style:none;}.gd-pls p{margin:0;}` +
    `.gd-pls .sh-b{margin-top:16px;margin-inline:-4px;padding-inline:4px;flex:1 1 auto;min-height:0;overflow:hidden auto;scrollbar-width:none;overscroll-behavior:contain;}.gd-pls .row2{flex:none;}`,
  row: `.gd-pls .row2{display:flex;flex-direction:row;gap:8px;margin-top:24px;}.gd-pls .row2>*{flex:1 1 0;min-width:0;}`,
  still: `${root}.rm .act:active{transform:none;opacity:.8;}`,
  rowDesktop: `.gd-pls .row2{margin-top:auto;padding-top:24px;}`,
  noError: `${root} .gd-pls .fe:empty{min-height:0;margin-top:0;}`,
  go: `${at} .a-go{background:var(--gd-lens);color:var(--gd-on-lens);font-weight:650;box-shadow:0 1px 0 rgba(255,255,255,.3) inset,0 8px 20px -8px rgba(0,0,0,.45);}${at} .a-go:focus-visible{outline-color:var(--gd-on-lens);}`,
});

export const planDeckReasonCss = (root: string): string => {
  const css = reasonCssParts(root, `${root} .gd-pls`);
  return (
    css.sheet +
    css.reset +
    css.ring +
    css.button +
    css.field +
    css.error +
    css.row +
    css.still +
    `@media (min-width:1024px){${css.rowDesktop}}` +
    css.noError +
    css.go
  );
};
