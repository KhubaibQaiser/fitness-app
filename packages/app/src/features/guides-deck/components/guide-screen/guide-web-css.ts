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
import { GUIDE_LAYOUT_MS } from '../../guide-motion';

export const GUIDE_STYLE_HREF = 'gd-guide';

const linear = (name: 'control' | 'layout') => `linear(${gdSpringCurve(name).points.join(',')})`;
const FALLBACK = cssBezier(GD_BEZIER.controlFallback);

export const guideWebCss = (): string => {
  const T = '.gd-guide';
  const WELL = 'border-radius:16px;background:var(--gd-well);box-shadow:var(--wellbox);';
  const SMALL = 'font:400 12px/16px var(--f-ui);color:var(--gd-ink2);';
  const LABEL = 'font:500 12px/16px var(--f-ui);color:var(--gd-ink2);';
  const DISC =
    'flex:none;border-radius:50%;display:grid;place-items:center;font-style:normal;color:var(--gd-ink);background:var(--gd-field);box-shadow:inset 0 0 0 1px var(--gd-edge);';
  return (
    `${T}${T}{--t-fade:${GD_MS.fade}ms;--t-move:${GD_MS.move}ms;--t-ui:${GD_MS.ui}ms;--t-rel:${GD_MS.release}ms;--t-lay:${GUIDE_LAYOUT_MS}ms;` +
    `--sp-ui:${FALLBACK};--sp-lay:${FALLBACK};` +
    `--f-ui:${gdFontFace('ui', 400).fontFamily};--f-display:${gdFontFace('display', 650).fontFamily};` +
    `--wellbox:inset 0 2px 4px -1px var(--gd-well-sh),inset 0 -1px 0 var(--gd-well-lo),0 1px 0 var(--gd-well-lip);` +
    `position:absolute;inset:0;overflow:hidden;color:var(--gd-ink);font:400 16px/24px var(--f-ui);}` +
    `@supports (transition-timing-function:linear(0,1)){${T}{--sp-ui:${linear('control')};--sp-lay:${linear('layout')};}}` +
    `${T} *{box-sizing:border-box;}` +
    `${T} :is(p,ul,ol){margin:0;padding:0;list-style:none;}` +
    `${T} .sr{position:absolute;width:1px;height:1px;margin:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap;}` +
    `${T} [role=button]:focus-visible,${T} button:focus-visible{outline:2px solid var(--gd-focus);outline-offset:-3px;}` +
    `${T} [role=group] [role=button]:focus-visible,${T} .lr:focus-visible{outline-offset:-2px;}` +
    `${T} .hb .gd-glass,${T} .bk2 .gd-glass{box-shadow:none;}` +
    `${T} .app{position:relative;z-index:1;width:100%;height:100%;max-width:520px;margin:0 auto;}` +
    `${T} .col{position:absolute;inset:calc(env(safe-area-inset-top,0px) + 12px) 16px 0;}` +
    `${T} .head{display:flex;flex-direction:row;align-items:center;gap:8px;min-height:52px;}` +
    `${T} .h1{flex:1;min-width:0;margin:0;font:650 24px/28px var(--f-display);letter-spacing:-.02em;color:var(--gd-ink-sky);}` +
    `${T} .hb{flex:none;color:var(--gd-ink);}` +
    `${T} .bkn{font:500 15px/20px var(--f-ui);color:var(--gd-ink);}` +
    `${T} .who{min-height:24px;margin:0 0 12px;display:flex;flex-direction:row;align-items:center;font:400 14px/20px var(--f-ui);color:var(--gd-ink-sky);}` +
    `${T} .deck{display:flex;flex-direction:column;gap:12px;}` +
    `${T} .deck>*{min-width:0;}` +
    `${T} .res{position:sticky;top:0;z-index:6;}` +
    `${T} .res-in{border-radius:28px;padding:8px 8px 8px 16px;}` +
    `${T} .rbk{position:absolute;inset:1px;border-radius:inherit;background:var(--gd-bar);opacity:0;transition:opacity var(--t-move);pointer-events:none;}` +
    `${T} .res-in>:not(.rbk){position:relative;}` +
    `${T} .res.stuck .rbk{opacity:1;}` +
    `${T} .top{display:flex;flex-direction:row;align-items:center;gap:4px;}` +
    `${T} .hero{flex:1;min-width:0;min-height:44px;display:flex;flex-direction:column;justify-content:center;}` +
    `${T} .hl{display:block;${LABEL}}` +
    `${T} .hn{display:block;font:650 20px/24px var(--f-display);letter-spacing:-.02em;overflow-wrap:anywhere;color:var(--gd-ink);}` +
    `${T} .hn small{font:500 14px/20px var(--f-ui);letter-spacing:0;color:var(--gd-ink2);white-space:nowrap;}` +
    `${T} .ch{margin-top:4px;}` +
    `${T} .more{flex:none;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;border:0;padding:0;background:none;color:var(--gd-ink2);cursor:pointer;}` +
    `${T} .turn{display:flex;transition:transform var(--t-ui) var(--sp-ui);}` +
    `${T} .res.open .more .turn{transform:rotate(180deg);}` +
    `${T} .fold{display:grid;grid-template-rows:0fr;opacity:0;visibility:hidden;padding-right:12px;transition:grid-template-rows var(--t-lay) var(--sp-lay),opacity var(--t-move),visibility 0s var(--t-lay);}` +
    `${T} .fold>*{min-height:0;overflow:hidden;margin:0 -8px;padding:8px 8px 4px;}` +
    `${T} .res.open .fold{grid-template-rows:1fr;opacity:1;visibility:visible;transition-delay:0s;}` +
    `${T} .ex{margin:12px 0;padding-right:8px;${SMALL}text-wrap:pretty;}` +
    `${T} .more,${T} .lr{transition:transform var(--t-rel) var(--sp-ui),background-color var(--t-fade) linear;-webkit-user-select:none;user-select:none;}` +
    `${T} .more:active,${T} .lr:active{transform:scale(.96);transition-duration:80ms;transition-timing-function:ease-out;}` +
    `${T} .lr{display:flex;flex-direction:row;align-items:center;border:0;background:none;text-align:start;cursor:pointer;}` +
    `${T} .lr span{flex:1;min-width:0;}` +
    `${T} [data-gd-scroll]{overflow-anchor:none;}` +
    `${T} .lr>:last-child:has(>svg){flex:none;color:var(--gd-ink2);}` +
    `${T} .toc li+li{border-top:1px solid var(--gd-rule);}` +
    `${T} .toc .lr{gap:10px;width:100%;min-height:44px;padding:6px 0;border-radius:8px;font:500 15px/20px var(--f-ui);color:var(--gd-ink2);}` +
    `${T} .toc .lr[aria-current=true]{color:var(--gd-ink);font-weight:650;}` +
    `${T} .toc em{font-style:normal;font-weight:400;color:var(--gd-ink2);white-space:nowrap;}` +
    `${T} .toc .n{width:24px;height:24px;font:650 12px/1 var(--f-display);${DISC}}` +
    `${T} .toc .n:empty{visibility:hidden;}` +
    `${T} .pair{position:relative;gap:12px;min-height:52px;margin:8px -8px 0;width:calc(100% + 16px);padding:6px 8px;border-radius:12px;color:var(--gd-ink);font:400 16px/24px var(--f-ui);}` +
    `${T} .pair::before{content:"";position:absolute;left:8px;right:8px;top:-4px;border-top:1px solid var(--gd-rule);}` +
    `${T} .pair b{display:block;font:500 16px/20px var(--f-ui);}` +
    `${T} .pair small{display:block;${SMALL}}` +
    `@media (hover:hover){${T} .lr:hover{background:var(--gd-hover);}}` +
    `${T} .art-in{display:block;border-radius:28px;padding:12px;}` +
    `${T} .art .sec{display:block;padding:4px 12px 8px;scroll-margin-top:84px;}` +
    `${T} .art .sec+.sec{margin-top:8px;padding-top:20px;border-top:1px solid var(--gd-rule);}` +
    `${T} .art .h2{display:flex;flex-direction:row;align-items:center;gap:10px;margin:0;font:650 20px/24px var(--f-display);letter-spacing:-.015em;color:var(--gd-ink);outline:0;}` +
    `${T} .art .h2 .n{width:28px;height:28px;font:650 14px/1 var(--f-display);${DISC}}` +
    `${T} .art .h3{display:block;margin:16px 0 6px;${LABEL}}` +
    `${T} .art .p{margin-top:8px;font:400 16px/24px var(--f-ui);max-width:70ch;text-wrap:pretty;}` +
    `${T} .art .q{color:var(--gd-ink2);}` +
    `${T} .art .s{font-size:14px;line-height:20px;color:var(--gd-ink2);}` +
    `${T} .fm{margin:12px -12px 0;padding:10px 16px;border-radius:16px;background:var(--gd-field);box-shadow:inset 0 0 0 1px var(--gd-rule);font:500 14px/22px var(--f-ui);overflow-wrap:anywhere;}` +
    `${T} .fm span{display:block;}` +
    `${T} .art .kv{margin:12px -12px 0;padding:8px 16px;${WELL}}` +
    `${T} .kv li{display:flex;flex-direction:row;align-items:center;justify-content:space-between;gap:16px;min-height:36px;padding:8px 0;font:400 14px/20px var(--f-ui);border-top:1px solid var(--gd-rule);}` +
    `${T} .kv li:first-child{border-top:0;}` +
    `${T} .kv span{flex:1 1 auto;min-width:0;}` +
    `${T} .kv small{display:block;${SMALL}}` +
    `${T} .kv b{font-weight:650;white-space:nowrap;text-align:end;}` +
    `${T} .wk{display:block;margin:12px -12px 0;padding:12px 16px;${WELL}}` +
    `${T} .art .wk .h3{margin:0 0 4px;}` +
    `${T} .wk p{max-width:70ch;text-wrap:pretty;font:500 16px/24px var(--f-ui);overflow-wrap:anywhere;}` +
    `${T} .wk b{font-weight:650;}` +
    `${T} .art .tagc{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;padding:8px 0 6px;}` +
    `${T} .tagc li{height:24px;padding:0 10px;border-radius:12px;background:var(--gd-thumb);box-shadow:inset 0 1px 0 var(--gd-edge-lo),inset 0 0 0 1px var(--gd-edge),0 1px 2px var(--gd-well-sh);font:500 12px/24px var(--f-ui);white-space:nowrap;}` +
    `${T} .day{display:block;margin-top:12px;}` +
    `${T} .mbar{display:flex;flex-direction:row;gap:2px;height:10px;}` +
    `${T} .mbar i{flex:var(--share) 1 0;min-width:4px;border-radius:4px;transition:flex-grow var(--t-lay) var(--sp-lay);}` +
    `@starting-style{${T} .mbar i{flex-grow:0;}}` +
    `${T} .key{display:flex;flex-wrap:wrap;gap:4px 16px;margin-top:8px;font:400 14px/20px var(--f-ui);color:var(--gd-ink2);}` +
    `${T} .key span{display:inline-flex;align-items:center;gap:6px;}` +
    `${T} .key i{width:8px;height:8px;border-radius:50%;}` +
    `${T} .key b{font-weight:500;color:var(--gd-ink);}` +
    `${T} .day i{background:var(--gd-lens);}` +
    `${T} .day .lunch{opacity:.55;}` +
    `${T} .day .dinner{opacity:.28;}` +
    `${T} .day .snack{background:none;box-shadow:inset 0 0 0 1.5px var(--gd-lens);}` +
    `${T} .gcard{display:block;margin:12px -12px 0;padding:12px 16px;${WELL}}` +
    `${T} .gt2{display:flex;flex-direction:row;align-items:baseline;justify-content:space-between;gap:12px;}` +
    `${T} .gt2 b{font:650 16px/20px var(--f-display);}` +
    `${T} .gt2 small{white-space:nowrap;${LABEL}}` +
    `${T} .gcard p{margin-top:2px;max-width:70ch;text-wrap:pretty;font:400 14px/20px var(--f-ui);color:var(--gd-ink2);}` +
    `${T} .pace{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:8px;}` +
    `${T} .pace>*{display:block;border-radius:12px;padding:8px 4px;text-align:center;background:var(--gd-field);box-shadow:inset 0 0 0 1px var(--gd-rule);}` +
    `${T} .pace small{display:block;${LABEL}}` +
    `${T} .pace b{display:block;font:650 16px/24px var(--f-display);white-space:nowrap;}` +
    `${T} .loading .pace b{color:transparent;border-radius:8px;background:var(--gd-field);animation:gd-guide-breathe 1.3s ease-in-out infinite alternate;}` +
    `@keyframes gd-guide-breathe{to{opacity:.35}}` +
    `${T} .bn{--c:var(--gd-over);display:flex;flex-direction:row;gap:8px;margin-top:12px;padding:12px 16px;border-radius:16px;background:var(--gd-well);box-shadow:var(--wellbox),inset 0 0 0 1px color-mix(in srgb,var(--c) 62%,transparent);font:400 14px/20px var(--f-ui);text-wrap:pretty;animation:gd-guide-drop var(--t-move) ${cssBezier(GD_BEZIER.scriptOut)};}` +
    `@keyframes gd-guide-drop{from{opacity:0;transform:translateY(-4px)}}` +
    `${T} .bn>:has(>svg){flex:none;margin-top:2px;color:var(--c);}` +
    `${T} .bn b{display:block;color:var(--c);font-weight:650;}` +
    `${T} .tb{display:inline-flex;align-items:center;min-height:44px;padding:0 4px;border:0;background:none;font:650 14px/20px var(--f-ui);color:var(--gd-ink);text-decoration:underline;text-underline-offset:4px;text-decoration-thickness:1px;cursor:pointer;}` +
    `@media (max-width:1023px){${T} .pace.kgc b{font-size:13px;}}` +
    `@media (min-width:1024px){` +
    `${T} .gd-veil{background:linear-gradient(90deg,var(--gd-veil) 0,var(--gd-veil) calc(${GD_SIDE_START} + 40px + min(960px,100vw - ${GD_SIDE_CLEAR})),transparent calc(${GD_SIDE_START} + 320px + min(960px,100vw - ${GD_SIDE_CLEAR})));}` +
    `${T} .app{max-width:none;}` +
    `${T} .col{inset:24px 16px 0 ${GD_SIDE_START};}${gdSideMoveCss(`${T} .col`)}` +
    `${T} .head{gap:12px;}` +
    `${T} .h1{flex:none;font-size:48px;line-height:52px;letter-spacing:-.03em;}` +
    `${T} .who{margin:0;max-width:1040px;font-size:16px;line-height:24px;}` +
    `${T} .deck{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:0 16px;align-items:start;max-width:1040px;margin-top:16px;}` +
    `${T} .res-in{padding:24px;}` +
    `${T} .hero{display:block;min-height:0;}` +
    `${T} .hl{font-size:13px;}` +
    `${T} .hn{font-size:28px;line-height:32px;}` +
    `${T} .fold{grid-template-rows:1fr;opacity:1;visibility:visible;padding-right:0;}` +
    `${T} .fold>*{padding-top:12px;}` +
    `${T} .ex{padding-right:0;}` +
    `${T} .art-in{padding:16px;}` +
    `${T} .art .sec{padding:4px 16px 12px;scroll-margin-top:16px;}` +
    `}` +
    `${T}.rm :is(.more,.lr):active{transform:none;opacity:.8;}` +
    `${T}.rm *,${T}.rm *::before,${T}.rm *::after{transition-property:opacity,background-color,color,visibility!important;transition-duration:120ms!important;transition-delay:0s!important;animation:none!important;}`
  );
};
