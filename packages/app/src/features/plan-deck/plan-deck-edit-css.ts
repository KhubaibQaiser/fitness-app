import { cssBezier, GD_BEZIER, GD_MS, gdFontFace } from '@gymos/ui';
import { PLAN_LEAVE_MS } from './plan-deck-save-css';

export const planDeckEditCss = (): string => {
  const T = '.gd-pl';
  const leave = `${PLAN_LEAVE_MS}ms`;
  const fast = cssBezier(GD_BEZIER.scriptIn);
  const ui = gdFontFace('ui', 400).fontFamily;
  return (
    `${T} .mi{all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent;display:flex;flex-direction:row;align-items:center;gap:12px;width:100%;min-height:48px;padding:6px 16px;border-radius:24px;font:500 16px/20px ${ui};color:var(--gd-ink);}` +
    `${T} .mi small{display:block;font:400 12px/16px ${ui};color:var(--gd-ink2);}` +
    `${T} .mi.dng{color:var(--gd-flag);}` +
    `${T} .mi[aria-disabled=true]{color:var(--gd-ink2);cursor:default;}` +
    `${T} .mi[aria-busy=true]{opacity:.6;cursor:default;}` +
    `${T} .mi:focus-visible{outline:2px solid var(--gd-focus);outline-offset:-2px;}` +
    `@media (hover:hover){${T} .mi:not([aria-disabled=true]):hover{background:var(--gd-hover);}}` +
    `${T}${T} .mn-s,${T}${T} .dl-s{position:fixed;inset:0;z-index:50;background:var(--gd-scrim);opacity:0;pointer-events:none;transition:opacity ${GD_MS.move}ms;}` +
    `${T}${T} .dl-s{z-index:60;}` +
    `${T}${T} .mn-s.on,${T}${T} .dl-s.on{opacity:1;pointer-events:auto;}` +
    `${T}${T} .mn{position:fixed;z-index:51;inset-inline:8px;bottom:calc(env(safe-area-inset-bottom,0px) + 8px);max-width:504px;margin:0 auto;opacity:0;pointer-events:none;transform:translateY(56px);transition:transform ${leave} ${fast},opacity ${leave};}` +
    `${T}${T} .mn.on{opacity:1;pointer-events:auto;transform:none;transition:transform 400ms var(--out),opacity ${GD_MS.move}ms;}` +
    `${T} .mn-g{padding:8px;overflow:auto;max-height:calc(100vh - env(safe-area-inset-top,0px) - 32px);}` +
    `${T} .mn .pl-e{margin-bottom:8px;}` +
    `${T}${T} .dlg{position:fixed;inset:0;z-index:61;margin:auto;width:min(360px,calc(100% - 32px));height:fit-content;opacity:0;pointer-events:none;transform:translateY(4%) scale(.96);transition:transform ${leave} ${fast},opacity ${leave};}` +
    `${T}${T} .dlg.on{opacity:1;pointer-events:auto;transform:none;transition:transform ${GD_MS.card}ms ${cssBezier(GD_BEZIER.card)},opacity ${GD_MS.move}ms;}` +
    `${T} .dl-in{padding:24px;outline:0;}` +
    `${T} .dl-in h2{margin:0;font:650 22px/28px ${gdFontFace('display', 650).fontFamily};letter-spacing:-.02em;text-wrap:balance;color:var(--gd-ink);}` +
    `${T} .dl-in p{margin-top:6px;font:400 15px/22px ${ui};color:var(--gd-ink2);text-wrap:pretty;}` +
    `.gd-pl .gd-pls .fe:empty{min-height:0;margin-top:0;}` +
    `${T} .dl-in p.fe{font:500 13px/16px ${ui};color:var(--gd-flag);}` +
    `${T} .dl-b{display:flex;flex-flow:row wrap;gap:8px;margin-top:20px;}` +
    `${T} .dl-b .act{flex:1;min-width:auto;height:48px;border-radius:14px;font-size:15px;}` +
    `${T} .a-no{background:var(--gd-flag);color:var(--gd-base);font-weight:650;}` +
    `${T} .a-go{background:var(--gd-lens);color:var(--gd-on-lens);font-weight:650;box-shadow:0 1px 0 rgba(255,255,255,.3) inset,0 8px 20px -8px rgba(0,0,0,.45);}${T} .a-go:focus-visible{outline-color:var(--gd-on-lens);}` +
    `${T} .act[aria-busy=true],${T} .act[aria-disabled=true]{opacity:.45;cursor:default;}` +
    `${T} .a-no[aria-busy=true]:not([aria-disabled=true]){opacity:1;}` +
    `.gd-pl .ren .act[aria-busy=true]{opacity:1;}.gd-pl .ren .act[aria-disabled=true]{opacity:.4;}` +
    `${T} :where(.stp button,.res5 button){all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent;}` +
    `${T} .it .ctl{display:contents;}` +
    `${T} .tools{display:flex;flex-direction:row;gap:16px;}` +
    `${T} .lnk[aria-disabled=true]{cursor:default;}${T} .sh-links .lnk[aria-disabled=true]:not([aria-busy=true]){opacity:.45;}` +
    `${T} .stp{display:inline-flex;flex-direction:row;align-items:center;border-radius:14px;background:var(--gd-field);box-shadow:inset 0 0 0 1px var(--gd-rule);}` +
    `${T} .stp button{width:44px;height:44px;display:grid;place-items:center;border-radius:14px;color:var(--gd-ink);transition:transform ${GD_MS.release}ms ${cssBezier(GD_BEZIER.controlFallback)};}` +
    `${T} .stp button:not([aria-disabled=true]):active{transform:scale(.96);transition-duration:${GD_MS.press}ms;transition-timing-function:ease-out;}` +
    `${T} .stp button[aria-disabled=true]{opacity:.35;cursor:default;}` +
    `${T} .stp output{min-width:76px;text-align:center;font:500 14px/20px ${ui};font-variant-numeric:tabular-nums;white-space:nowrap;}` +
    `${T} .nf{grid-column:1/-1;display:flex;flex-direction:row;flex-wrap:wrap;align-items:center;gap:0 8px;font:500 12px/16px ${ui};color:var(--gd-flag);}` +
    `${T} .nf .lnk{min-height:44px;}${T} .nf>span{max-width:calc(100% - 20px);}${T} .well>.nf{padding:4px 0 12px;}${T} .hd>.nf,${T} .sh-b>.nf{margin-top:8px;}` +
    `${T} .tot{transition:opacity ${GD_MS.move}ms;}` +
    `${T} .sh-links{display:flex;flex-direction:row;flex-wrap:wrap;gap:8px 20px;margin-top:12px;}` +
    `${T} .q5{margin-top:16px;}${T} .q5 .fld::-webkit-search-cancel-button{display:block;}${T} .res5{margin-bottom:12px;}${T} .res5 li+li{border-top:1px solid var(--gd-rule);}` +
    `${T} .res5 button{width:100%;min-height:52px;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 12px;align-items:center;padding:8px 4px;border-radius:10px;text-align:start;font:400 14px/20px ${ui};color:var(--gd-ink);}` +
    `${T} .res5 button:focus-visible,${T} .stp button:focus-visible{outline:2px solid var(--gd-focus);outline-offset:-2px;}` +
    `${T} .res5 b{font-weight:500;text-wrap:pretty;}` +
    `${T} .res5 span{font-size:13px;color:var(--gd-ink2);font-variant-numeric:tabular-nums;white-space:nowrap;}` +
    `${T} .res5 small{grid-column:1/-1;font:500 12px/16px ${ui};color:var(--gd-flag);}` +
    `${T} .res5 [aria-disabled=true]{cursor:default;}${T} .res5 [aria-disabled=true] b{color:var(--gd-ink2);}` +
    `@media (hover:hover){${T} .res5 button:not([aria-disabled=true]):hover{background:var(--gd-hover);}}` +
    `${T} .empty5{padding:12px 0;font:400 14px/20px ${ui};color:var(--gd-ink2);}` +
    `${T} .danger{color:var(--gd-flag);background:var(--gd-field);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--gd-flag) 50%,transparent);}` +
    `${T} .sh-h{margin-top:4px;font:500 12px/16px ${ui};color:var(--gd-ink2);}` +
    `${T} .add5{min-height:44px;}${T} .add5[aria-disabled=true]{opacity:.45;cursor:default;}` +
    `${T} .dot5{width:6px;height:6px;border-radius:50%;background:currentColor;animation:gdpl-breathe 600ms ease-in-out infinite alternate;}` +
    `${T} .bz5{padding:6px 0 14px;}${T} .bz5 .stage-l{margin-top:0;font-size:14px;line-height:20px;}${T} .bz5 .skel{margin-inline-start:16px;}` +
    `${T} .fail5{display:flex;flex-direction:row;align-items:flex-start;gap:10px;padding:12px 0;border-bottom:1px solid var(--gd-rule);font:400 14px/20px ${ui};color:var(--gd-ink);}` +
    `${T} .fail5>:first-child{flex:none;margin-top:2px;color:var(--gd-flag);}${T} .fail5>:last-child{flex:1;min-width:0;line-height:20px;}${T} .fail5 b{display:block;font:650 14px/20px ${ui};color:var(--gd-ink);}` +
    `${T} .fail5 p{display:block;font:400 14px/20px ${ui};margin-top:2px;color:var(--gd-ink2);text-wrap:pretty;}` +
    `${T} .fit5{display:flex;flex-direction:row;align-items:center;flex-wrap:wrap;gap:4px 12px;margin-top:8px;}${T} .fit5 .lnk{min-height:44px;}${T} .fit5 .lnk[aria-disabled=true]:not([aria-busy=true]){opacity:.45;}` +
    `${T} .fail5 .acts{display:flex;flex-direction:row;flex-wrap:wrap;gap:0 20px;margin-top:4px;}${T} .fail5 .lnk,${T} .undo5 .lnk{min-height:44px;}` +
    `${T} .undo5{display:flex;flex-direction:row;flex-wrap:wrap;align-items:center;gap:0 8px;padding-top:4px;font:400 13px/20px ${ui};color:var(--gd-ink2);}` +
    `${T} .fail5:last-child{border-bottom:0;}${T} .fail5.calm>:first-child{color:var(--gd-over);}` +
    `${T} .m-h .lnk{margin-inline-start:auto;}${T} .sn-c .bz5{padding-top:12px;}${T} .addsn{display:flex;flex-direction:row;gap:20px;margin-top:4px;}${T} .addsn .lnk{scroll-margin-block:72px 24px;}${T} .meal:not([inert]) .m-h .lnk[aria-disabled=true]{opacity:.45;}${T} .meals>.meal[inert]{opacity:.45;}` +
    `${T} .pick5{display:flex;flex-direction:column;gap:8px;}` +
    `${T} .pick5 button{all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent;width:100%;min-height:76px;display:grid;grid-template-columns:40px minmax(0,1fr) 16px;gap:2px 12px;align-items:center;padding:14px 16px;border-radius:20px;background:var(--gd-field);box-shadow:inset 0 0 0 1px var(--gd-rule);color:var(--gd-ink);transition:transform ${GD_MS.release}ms ${cssBezier(GD_BEZIER.controlFallback)};}` +
    `${T} .pick5 button:active{transform:scale(.96);transition-duration:${GD_MS.press}ms;transition-timing-function:ease-out;}` +
    `${T} .pick5 button:focus-visible{outline:2px solid var(--gd-focus);outline-offset:-2px;}` +
    `@media (hover:hover){${T} .pick5 button:hover{background:var(--gd-hover);}}` +
    `${T} .pick5 .ic5{grid-row:1/span 2;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:var(--gd-thumb);box-shadow:inset 0 1px 0 var(--gd-edge-lo),inset 0 0 0 1px var(--gd-edge);}` +
    `${T} .pick5 b{font:650 15px/20px ${ui};}${T} .pick5 small{grid-column:2;font:400 13px/18px ${ui};color:var(--gd-ink2);text-wrap:pretty;}` +
    `${T} .pick5 .go{grid-column:3;grid-row:1/span 2;color:var(--gd-ink2);}` +
    `${T} .pl-h h1:focus,${T} .mt h1:focus,${T} .bz5 .stage-l:focus{outline:0;}` +
    `${T} .pl-a{display:flex;flex-direction:row;gap:8px;margin-top:16px;}${T} .pl-a .act{flex:1;height:46px;border-radius:14px;font-size:15px;}` +
    `.gd-pls .pl-w.al{margin-top:0;}${T} .ck{position:relative;display:flex;flex-direction:row;gap:12px;align-items:flex-start;min-height:44px;padding:10px 0;font:400 15px/22px ${ui};color:var(--gd-ink);cursor:pointer;}` +
    `${T} .ck input{position:absolute;opacity:0;width:24px;height:24px;margin:0;}` +
    `${T} .ck>i{flex:none;width:24px;height:24px;border-radius:8px;display:grid;place-items:center;background:var(--gd-field);box-shadow:inset 0 0 0 1.5px var(--gd-ink2);color:var(--gd-on-lens);transition:background-color ${GD_MS.fade}ms,box-shadow ${GD_MS.fade}ms;}` +
    `${T} .ck>i path{stroke-dasharray:22;stroke-dashoffset:22;transition:stroke-dashoffset ${GD_MS.move}ms var(--out);}` +
    `${T} .ck input:checked+i{background:var(--gd-lens);box-shadow:none;}${T} .ck input:checked+i path{stroke-dashoffset:0;}` +
    `${T} .ck input:focus-visible+i{outline:2px solid var(--gd-focus);outline-offset:2px;}` +
    `${T} .stamp{position:absolute;inset:0;margin:auto;z-index:9;width:72px;height:72px;border-radius:50%;display:grid;place-items:center;background:var(--gd-lens);color:var(--gd-on-lens);box-shadow:var(--gd-shadow);opacity:0;pointer-events:none;transform:scale(.3);transition:transform 300ms ${cssBezier(GD_BEZIER.card)},opacity ${GD_MS.move}ms;}` +
    `${T} .stamp path{stroke-dasharray:30;stroke-dashoffset:30;transition:stroke-dashoffset 240ms var(--out) 60ms;}` +
    `${T} .done>.stamp{opacity:1;transform:none;}${T} .done>.stamp path{stroke-dashoffset:0;}` +
    `${T} .sweep{position:absolute;z-index:8;top:0;bottom:0;left:0;width:55%;pointer-events:none;opacity:0;background:linear-gradient(100deg,transparent,var(--gd-edge-hi) 48%,transparent);transform:translateX(-110%);}` +
    `${T} .done>.sweep{opacity:.9;transform:translateX(290%);transition:transform 520ms cubic-bezier(.4,0,.2,1);}` +
    `${T} .c-in{transition:opacity ${GD_MS.move}ms;}${T} .pane.done .c-in{opacity:.35;}` +
    `${T}.rm .stamp{transform:none;transition:opacity ${GD_MS.reduced}ms;}${T}.rm .stamp path,${T}.rm .ck>i path{stroke-dashoffset:0;transition:none;}${T}.rm .done>.sweep{opacity:0;transition:none;}` +
    `${T}.rm .ck input:not(:checked)+i path{stroke-dashoffset:22;}${T}.rm .c-in,${T}.rm .ck>i{transition-duration:${GD_MS.reduced}ms;}` +
    `@keyframes gdpl-bump0{35%{transform:scale(1.06);}}@keyframes gdpl-bump1{35%{transform:scale(1.06);}}` +
    `${T} .op.bump-0{animation:gdpl-bump0 ${GD_MS.release}ms ${cssBezier(GD_BEZIER.controlFallback)};}` +
    `${T} .op.bump-1{animation:gdpl-bump1 ${GD_MS.release}ms ${cssBezier(GD_BEZIER.controlFallback)};}` +
    `${T}.rm .op.bump-0,${T}.rm .op.bump-1,${T}.rm .dot5{animation:none;}` +
    `${T}.rm .stp button{transition:none;}${T}.rm .stp button:not([aria-disabled=true]):active{transform:none;opacity:.8;}` +
    `${T}${T}.rm .mn,${T}${T}.rm .dlg{transform:none;transition:opacity ${GD_MS.reduced}ms;}` +
    `${T}${T}.rm .mn-s,${T}${T}.rm .dl-s{transition-duration:${GD_MS.reduced}ms;}` +
    `@media (min-width:1024px){` +
    `${T}${T} .mn{inset-inline:auto var(--end);top:var(--top);bottom:auto;width:280px;margin:0;transform:scale(.94);transform-origin:100% 0;}` +
    `${T}${T} .mn.on{transform:none;}` +
    `${T}${T} .mn-s{background:transparent;}` +
    `${T} .mi{min-height:44px;border-radius:16px;}` +
    `${T} .pl-a .act{flex:0 1 280px;height:56px;border-radius:16px;font-size:16px;}` +
    `}`
  );
};
