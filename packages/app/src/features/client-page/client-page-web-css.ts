import { cssBezier, GD_BEZIER, GD_MS, GD_SKY_CLASS, gdFontFace, gdSpringCurve } from '@gymos/ui';
import { clientPageProgressCss } from './client-page-progress-css';
import { clientPageSkeletonCss } from './client-page-skeleton-css';

export const CLIENT_PAGE_STYLE_HREF = 'gd-client-page';

const linear = (name: 'control' | 'layout') => `linear(${gdSpringCurve(name).points.join(',')})`;
const FALLBACK = cssBezier(GD_BEZIER.controlFallback);

/**
 * Where the pane sits on desktop: the open-client move's landing box (shared 9.20, `gdMovePageBox` on the
 * Clients stage), so the page takes over the flown card with no cut. The stage starts after the roster column
 * (248 + 356 + 32, compact 248 + 304 + 24), 100 from the top (24 + the 76 header block), at most 900 wide, and
 * runs to 24 above the bottom whatever its content (owner, 2026-12-11); the content scrolls inside it.
 */
const DESKTOP = {
  top: 100,
  start: 636,
  end: 32,
  compactStart: 576,
  compactEnd: 24,
  maxWidth: 900,
} as const;

/**
 * Web: the client page's stylesheet (docs/revamp/design/client-page/design.md 3 to 9, shared 9.21 to 9.25),
 * the approved prototype's rules scoped under `.gd-cp`, reading only the `--gd-*` tokens. Glass is the shared
 * `gd-glass` recipe.
 */
export const clientPageWebCss = (): string => {
  const T = '.gd-cp';
  const d = DESKTOP;
  return (
    `${T}${T}{--t-move:${GD_MS.move}ms;--t-lay:492ms;--sp-ui:${FALLBACK};--sp-lay:${FALLBACK};--out:${cssBezier(GD_BEZIER.out)};` +
    `--card:${cssBezier(GD_BEZIER.card)};--f-ui:${gdFontFace('ui', 400).fontFamily};--f-display:${gdFontFace('display', 650).fontFamily};` +
    `--wellbox:inset 0 2px 4px -1px var(--gd-well-sh),inset 0 -1px 0 var(--gd-well-lo),0 1px 0 var(--gd-well-lip);--in:12px;` +
    `position:absolute;inset:0;overflow:hidden;color:var(--gd-ink);font:400 16px/24px var(--f-ui);}` +
    `@supports (transition-timing-function:linear(0,1)){${T}{--sp-ui:${linear('control')};--sp-lay:${linear('layout')};}}` +
    `${T} *{box-sizing:border-box;}${T} p,${T} h1{margin:0;}` +
    // Only the page's own buttons and its "Log weigh-in" link (the shared controls render `<button>` too and keep their styles); `:where` keeps it below `.rnd` and `.mi`.
    `${T} :where(button.rnd,button.mi,button.lnk,a.few-go,button.addn,button.rtt){all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent;}` +
    `${T} .sr{position:absolute;width:1px;height:1px;margin:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap;}` +
    `${T} :focus-visible{outline:2px solid var(--gd-focus);outline-offset:-3px;}` +
    `${T} [role=group] [role=button]:focus-visible{outline-offset:-2px;}` +
    `${T} [role=status] [role=button]:focus-visible,${T} .step [role=button]:focus-visible,${T} .step [role=link]:focus-visible{outline-color:var(--gd-on-lens);outline-offset:-4px;}` +
    // The pane (3.1): the Clients card's geometry on the phone; its scroller with the 12 px padding.
    `${T} .card2{position:absolute;inset:calc(env(safe-area-inset-top,0px) + 8px) 16px calc(env(safe-area-inset-bottom,0px) + 92px);overflow:hidden;display:flex;flex-direction:column;}` +
    `${T} .c-in{flex:1 1 auto;min-height:0;overflow:hidden auto;scrollbar-width:none;overscroll-behavior:contain;padding:0 12px 12px;}` +
    `${T} .c-in::-webkit-scrollbar{display:none;}` +
    // The roster screen under the page draws the sky: beside it from 1024 (3.2), and under it on the phone, where
    // the page grows out of a row and shrinks back into it. Only once the roster is mounted (`gd-cl`), so a
    // direct load keeps the page's own sky on its first paint.
    `body:has(.gd-cl) ${T}>.${GD_SKY_CLASS}{display:none;}` +
    `${T} .in{margin-left:var(--in);margin-right:var(--in);}` +
    // Another client's page replaces this one in place (7.4): the content fades toward 0, the new one is placed 120 ms in.
    `${T} .cw.out{opacity:0;transition:opacity 240ms ease;}${T}.rm .cw.out{transition:none;}` +
    // The strip (5.1, shared 9.22) and the round header buttons (9.21).
    `${T} .strip{position:sticky;top:0;z-index:6;height:44px;display:flex;flex-direction:row;align-items:center;margin:0 -12px;padding:0 16px;font-size:14px;line-height:20px;transition:background-color var(--t-move);}` +
    `${T} .rnd{position:relative;flex:none;width:44px;height:44px;display:grid;place-items:center;color:var(--gd-ink);border-radius:50%;}` +
    `${T} .rnd>span{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;background:var(--gd-field);box-shadow:inset 0 1px 0 var(--gd-edge-lo),inset 0 0 0 1px var(--gd-edge);}` +
    `${T} .rnd:focus-visible{outline-offset:-6px;}` +
    `${T} .back{margin-left:-8px;margin-right:4px;}${T} .more{margin-right:-8px;}` +
    `${T} .sl{position:relative;flex:1;min-width:0;height:100%;}` +
    `${T} .kind,${T} .peek{position:absolute;inset:0;display:flex;flex-direction:row;align-items:center;gap:8px;white-space:nowrap;transition:opacity var(--t-move);}` +
    `${T} .kind{font:650 14px/20px var(--f-ui);}${T} [data-c=flag]{color:var(--gd-flag);}${T} [data-c=over]{color:var(--gd-over);}${T} [data-c=draft]{color:var(--gd-draft);}${T} [data-c=ink2]{color:var(--gd-ink2);}` +
    `${T} .peek{opacity:0;}` +
    `${T} .peek b{font:650 16px/20px var(--f-display);letter-spacing:-.01em;min-width:0;overflow:hidden;text-overflow:ellipsis;color:var(--gd-ink);}` +
    `${T} .peek span{flex:none;font:400 14px/20px var(--f-ui);color:var(--gd-ink2);}` +
    `${T} .stuck .kind{opacity:0;}${T} .stuck .peek{opacity:1;}` +
    // The name and the safety line (5.2).
    `${T} .nm{font:650 32px/39px var(--f-display);letter-spacing:-.025em;margin-top:4px;color:var(--gd-ink);display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;overflow-wrap:anywhere;}` +
    `${T} .care{display:flex;flex-direction:row;align-items:flex-start;gap:6px;margin-top:8px;font:500 14px/20px var(--f-ui);color:var(--gd-flag);}` +
    `${T} .care>div{margin-top:2px;flex:none;}${T} :is(.care,.tg,.pl-w.al)>span{color:inherit;}` +
    // The sections row (5.3, shared 9.22, 9.23) and the pinned bar.
    `${T} .secw{position:sticky;top:44px;z-index:5;margin:8px -12px 0;padding:4px 12px 8px;border-radius:0 0 20px 20px;transition:background-color var(--t-move),box-shadow var(--t-move);}` +
    `${T} .stuck .strip,${T} .stuck .secw{background:var(--gd-bar);-webkit-backdrop-filter:blur(22px) saturate(1.6);backdrop-filter:blur(22px) saturate(1.6);}` +
    `${T} .stuck .secw{box-shadow:0 1px 0 var(--gd-edge),0 16px 24px -20px var(--gd-lift-sh);}` +
    // The page's regions (3.1, 3.2).
    `${T} .r-step{padding-top:8px;isolation:isolate;}` +
    `${T} .r-fig{margin-top:8px;}` +
    `${T} .r-main{display:flex;flex-direction:column;gap:8px;margin-top:16px;}` +
    // Plan's two wells under the plan (5.9, layout v3): stacked, side by side from 1024 when two fit.
    `${T} .pl2{display:grid;gap:8px;margin-top:8px;}` +
    // The next-steps stack (5.4, shared 9.24).
    `${T} .steps{position:relative;display:grid;padding-top:calc(var(--bk,0)*10px);padding-bottom:12px;}` +
    `${T} .step{grid-area:1/1;position:relative;display:flex;flex-direction:column;border-radius:20px;padding:16px;overflow:hidden;background:var(--gd-thumb);` +
    `box-shadow:inset 0 1px 0 var(--gd-edge-lo),inset 0 0 0 1px var(--gd-edge),0 10px 24px -14px var(--gd-lift-sh);` +
    `transform-origin:50% 0;transform:translateY(calc(var(--d)*-10px)) scale(calc(1 - var(--d)*.055));z-index:calc(10 - var(--d));transition:transform 440ms var(--card),opacity 440ms var(--card);}` +
    `${T} .step:not(.front){position:absolute;inset:0;}` +
    `${T} .step[data-d="1"]{opacity:.8;}${T} .step[data-d="2"]{opacity:.55;}${T} .step.deep{opacity:0;pointer-events:none;}` +
    `${T} .step:not(.front) .s-in{opacity:0;}` +
    `${T} .s-in{display:flex;flex-direction:column;flex:1;}` +
    `${T} .s-t{display:block;font:400 16px/24px var(--f-ui);text-wrap:pretty;max-width:44ch;color:var(--gd-ink);}${T} .s-t b{font-weight:650;}` +
    `${T} .s-row{display:flex;flex-direction:row;gap:8px;margin-top:auto;padding-top:12px;}${T} .s-row>*{flex:1;}` +
    `${T} .s-row,${T} .pl-b.go{transition:opacity var(--t-move),visibility 0s;}` +
    `@keyframes gdcp-deal{from{transform:translateY(46%) scale(.94);opacity:0;}}` +
    `${T} .step.deal{animation:gdcp-deal 440ms var(--card) both;}` +
    `${T} .calm{display:flex;flex-direction:row;align-items:center;gap:12px;padding:4px var(--in) 12px;}` +
    `${T} .calm .e-ic{display:grid;place-items:center;width:40px;height:40px;flex:none;}` +
    `${T} .calm .e-ic .gd-glass{box-shadow:inset 0 0 0 1px var(--gd-edge);}` +
    `${T} .calm b{display:block;color:var(--gd-ink);font:500 16px/20px var(--f-ui);}` +
    `${T} .calm span{display:block;font:400 14px/20px var(--f-ui);color:var(--gd-ink2);}` +
    // The figure (5.5).
    `${T} .metric{display:flex;flex-direction:row;align-items:baseline;flex-wrap:wrap;column-gap:8px;}` +
    `${T} .num{font:650 48px/48px var(--f-display);letter-spacing:-.03em;}` +
    `${T} .unit{font:650 20px/24px var(--f-display);}` +
    `${T} .cap{color:var(--gd-ink2);font:400 14px/20px var(--f-ui);}` +
    `${T} .plotwrap{margin-top:16px;}` +
    `${T} .pace{display:block;margin-top:12px;color:var(--gd-ink);font:400 16px/24px var(--f-ui);text-wrap:pretty;}${T} .pace b{font-weight:650;}` +
    // The page's chart additions (shared 9.18): the 13/20 caption that rolls (10.4), the range control in its line,
    // Progress's legend 10 under the axis, and "Log weigh-in" 12 under the no-data plot.
    `${T} .plotcap{display:block;min-height:20px;margin-inline-end:12px;font:400 13px/20px var(--f-ui);color:var(--gd-ink2);}` +
    // The plot's height moves on the layout spring (shared 9.18): the shared chart's plot box is its second child.
    `${T} .r-fig .plotwrap>div>div:nth-child(2){transition:flex-basis var(--t-lay) var(--sp-lay);}${T}.rm .r-fig .plotwrap>div>div:nth-child(2){transition:none;}` +
    `${T} .roll{display:inline-block;position:relative;overflow:hidden;vertical-align:bottom;}` +
    `${T} .roll>span{display:inline-block;white-space:nowrap;}` +
    `${T} .roll .r-in{animation:gdcp-rin ${GD_MS.rollIn}ms ${cssBezier(GD_BEZIER.scriptOut)} both;}` +
    `${T} .roll .r-out{position:absolute;left:0;top:0;animation:gdcp-rout ${GD_MS.rollOut}ms ${cssBezier(GD_BEZIER.scriptIn)} both;}` +
    `@keyframes gdcp-rin{from{transform:translateY(80%);opacity:0;}}@keyframes gdcp-rout{to{transform:translateY(-80%);opacity:0;}}@keyframes gdcp-gone{to{opacity:0;}}` +
    `${T} .rng{margin:-4px 0;}` +
    `${T} .lg{display:flex;flex-direction:row;flex-wrap:wrap;gap:4px 16px;margin-top:10px;font:500 12px/16px var(--f-ui);color:var(--gd-ink2);}` +
    `${T} .lg span{display:flex;flex-direction:row;align-items:center;gap:6px;}` +
    `${T} .lg i{width:18px;height:0;border-top:1.5px solid var(--gd-ink);}` +
    `${T} .lg .l2{border-top-style:dashed;}${T} .lg .l3{border-top:1px dotted var(--gd-ink2);}` +
    `${T} .few-go{display:flex;flex-direction:row;align-items:center;justify-content:center;gap:8px;width:fit-content;height:46px;margin-top:12px;padding:0 20px;border-radius:14px;` +
    `font:500 15px/24px var(--f-ui);color:var(--gd-ink);background:var(--gd-field);box-shadow:inset 0 0 0 1px var(--gd-rule);}` +
    `${T} .few-go:focus-visible{outline-offset:-4px;}` +
    // The notes' dated rail (5.10, shared 9.27).
    `${T} .tl{list-style:none;margin:0;padding:4px 0 0;position:relative;display:grid;gap:10px;}` +
    `${T} .tl::before{content:"";position:absolute;left:3px;top:12px;bottom:8px;width:1px;background:var(--gd-rule);}` +
    `${T} .tl li{position:relative;padding-left:20px;}` +
    `${T} .tl li::before{content:"";position:absolute;left:0;top:5px;width:7px;height:7px;border-radius:50%;background:var(--gd-ink2);}` +
    `${T} .tl li.fu::before{background:var(--gd-base);box-shadow:inset 0 0 0 1.5px var(--gd-ink2);}` +
    `${T} .tl li.now::before{left:-2px;top:3px;width:11px;height:11px;background:var(--gd-lens);box-shadow:0 0 0 3px color-mix(in srgb,var(--gd-lens) 18%,transparent);}` +
    `${T} .tl time{display:block;font:500 12px/16px var(--f-ui);color:var(--gd-ink2);}` +
    `${T} .tl p{font:400 14px/20px var(--f-ui);margin-top:2px;}${T} .tl p b{font-weight:650;}${T} .tl p .q{color:var(--gd-ink2);}` +
    // Plan (5.9): the head, the kcal, the macro bar and its key, the line, the action; the side wells.
    `${T} .pl-h{display:flex;flex-direction:row;align-items:center;gap:8px;min-height:24px;}` +
    `${T} .pl-h b{font:650 20px/24px var(--f-display);letter-spacing:-.015em;}` +
    `${T} .pl-h .cap{margin-left:auto;text-align:right;}` +
    `${T} .pl-k{margin-top:16px;}` +
    `${T} .mbar{display:flex;flex-direction:row;gap:2px;height:8px;margin-top:16px;border-radius:4px;overflow:hidden;}` +
    `${T} .mbar i,${T} .mac i{display:block;background:color-mix(in srgb,var(--gd-ink) var(--a),transparent);}` +
    `${T} .mbar i{flex-basis:0;}` +
    `${T} .mac{display:flex;flex-direction:row;flex-wrap:wrap;gap:4px 16px;margin-top:10px;font:400 14px/20px var(--f-ui);white-space:normal;color:var(--gd-ink2);}` +
    `${T} .mac span{display:flex;flex-direction:row;align-items:center;gap:6px;}` +
    `${T} .mac i{width:8px;height:8px;border-radius:2px;}${T} .mac b{color:var(--gd-ink);font-weight:500;}` +
    `${T} .pl-w{display:block;margin-top:16px;font:400 16px/24px var(--f-ui);color:var(--gd-ink2);max-width:44ch;text-wrap:pretty;}` +
    `${T} .pl-w.al{display:flex;flex-direction:row;gap:8px;color:var(--gd-over);font-weight:500;}` +
    `${T} .pl-w.al>svg,${T} .pl-w.al>div{flex:none;margin-top:4px;}` +
    `${T} .pl-a{display:flex;flex-direction:row;margin-top:16px;}${T} .pl-b{flex:1;display:flex;flex-direction:row;}${T} .pl-b>*{flex:1 1 auto;}` +
    `${T} .gd-well .hrow{display:flex;flex-direction:row;align-items:center;gap:12px;margin-bottom:8px;}${T} .gd-well .hrow .wh{margin:0;}${T} .gd-well .hrow:has(.gd-ood){gap:12px 8px;margin-bottom:4px;}` +
    `${T} .lnk{position:relative;display:inline-flex;align-items:center;gap:6px;min-height:28px;margin-left:auto;padding:0 2px;font:500 13px/20px var(--f-ui);color:var(--gd-ink);border-radius:8px;}` +
    `${T} .lnk::after{content:"";position:absolute;inset:-8px;}${T} .lnk:focus-visible{outline-offset:3px;}` +
    `${T} .tags{display:flex;flex-direction:row;flex-wrap:wrap;gap:6px;padding:4px 0 6px;}` +
    `${T} .chip.pl{padding:0 10px;}` +
    `${T} .tg{display:flex;flex-direction:row;align-items:center;gap:6px;padding-top:6px;font:500 12px/16px var(--f-ui);color:var(--gd-ink2);}` +
    `${T} .tg.sev{color:var(--gd-flag);}` +
    `${T} .none{display:block;font:400 14px/20px var(--f-ui);color:var(--gd-ink2);padding:6px 0;}` +
    // Wells (shared 4, 9.27) and the details well (5.6).
    `${T} .well{flex:none;border-radius:16px;padding:12px 16px;background:var(--gd-well);box-shadow:var(--wellbox);}` +
    `${T} .well.flat{padding:4px 16px;}` +
    `${T} .kv>div{display:flex;flex-direction:row;align-items:center;justify-content:space-between;gap:16px;min-height:36px;font:400 14px/20px var(--f-ui);border-top:1px solid var(--gd-rule);}` +
    `${T} .kv{margin:0;}${T} .kv>div:first-child{border-top:0;}` +
    `${T} .kv dt{color:var(--gd-ink2);font-weight:400;flex:none;}` +
    `${T} .kv dd{margin:0;color:var(--gd-ink);font-weight:500;min-width:0;display:flex;flex-direction:row;align-items:center;gap:8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}` +
    `${T} .kv dd.ed{overflow:visible;}` +
    `${T} .kv em{font-style:normal;font-weight:400;color:var(--gd-ink2);margin-inline-start:6px;}` +
    // Owner, 2026-12-11: more runs in the same well, one rule between them; the measurements run has a label. Layout v3
    // (5.6): each run keeps its rule 1 px up and the wrapper clips the one at the top of a column, so none starts with a line.
    // A block box, not the View's flex column, so `columns` can flow the runs from 1024.
    `${T} .kvw{display:block;overflow:hidden;}` +
    `${T} .kvw>div{position:relative;top:-1px;break-inside:avoid;border-top:1px solid var(--gd-rule);}` +
    `${T} .kvh{display:flex;flex-direction:row;align-items:flex-end;justify-content:space-between;gap:16px;margin:0;padding:12px 0 4px;font:500 12px/16px var(--f-ui);color:var(--gd-ink2);}` +
    `${T} .chip{flex:none;display:inline-flex;align-items:center;gap:6px;height:24px;padding:0 10px 0 8px;border-radius:12px;font:500 12px/16px var(--f-ui);background:var(--gd-thumb);` +
    `box-shadow:inset 0 1px 0 var(--gd-edge-lo),inset 0 0 0 1px var(--gd-edge),0 1px 2px var(--gd-well-sh);}` +
    `${T} .chip i{width:6px;height:6px;border-radius:50%;background:currentColor;}` +
    `${T} .chip.off i{background:none;box-shadow:inset 0 0 0 1.5px currentColor;}` +
    // Notes (5.7, shared 9.26): the note body, the rail's items, "Add note".
    `${T} .nb{font:400 14px/20px var(--f-ui);margin-top:2px;overflow-wrap:anywhere;}${T} .nb.n0{margin-top:0;}` +
    `${T} .nb p,${T} .nb ul,${T} .nb ol{margin:0;}${T} .nb b{font-weight:650;}` +
    `${T} .nb a{color:var(--gd-ink);text-decoration:underline;text-underline-offset:2px;cursor:pointer;}` +
    `${T} .nb a:focus-visible{outline:2px solid var(--gd-focus);outline-offset:2px;border-radius:2px;}` +
    // A revealed link's address, under the note (ruling 2026-12-11).
    `${T} .nb .na{display:block;color:var(--gd-ink2);overflow-wrap:anywhere;}${T} .nb .na:empty{display:none;}` +
    // The editor library draws its own list markers; these put back plain discs and numbers (9.26).
    `${T} :is(.nb .et-view,.ta .eti-editor) :is(ul,ol)>li{display:list-item;}${T} :is(.nb .et-view,.ta .eti-editor) :is(ul,ol)>li::before{content:none;}` +
    `${T} :is(.nb,.nb .et-view) :is(ul,ol){margin:0;padding-left:20px;}${T} :is(.nb,.nb .et-view) ul{list-style:disc;}${T} :is(.nb,.nb .et-view) ol{list-style:decimal;}` +
    `${T} .tl .nb li{position:static;padding-left:0;}${T} .tl .nb li::before{content:none;}` +
    `${T} .nsk i{height:16px;margin:4px 0 6px;}${T} .nsk i+i{width:60%;}` +
    `${T} .addn{display:flex;flex-direction:row;align-items:center;justify-content:center;gap:8px;width:100%;height:44px;margin:8px 0 4px;border-radius:14px;` +
    `font:500 15px/24px var(--f-ui);color:var(--gd-ink);background:var(--gd-field);box-shadow:inset 0 0 0 1px var(--gd-rule);}` +
    `${T} .addn:focus-visible{outline-offset:-4px;}` +
    // The Add note sheet (5.12) and its rich text field (shared 9.26). The page takes no pointer on desktop; the sheet does.
    `${T} .nsh{display:contents;pointer-events:auto;}` +
    `${T} .nf{margin-top:20px;}` +
    `${T} .fl{display:block;margin-bottom:6px;font:500 13px/16px var(--f-ui);color:var(--gd-ink2);}` +
    `${T} .fl .req{font:inherit;font-style:normal;color:var(--gd-flag);margin-left:2px;}` +
    `${T} .rt{border-radius:16px;background:var(--gd-field);box-shadow:inset 0 0 0 1px var(--gd-rule);overflow:hidden;}` +
    `${T} .rt:focus-within{box-shadow:inset 0 0 0 2px var(--gd-focus);}${T} .rt.bad{box-shadow:inset 0 0 0 1.5px var(--gd-flag);}` +
    `${T} .rtb{display:flex;flex-direction:row;gap:4px;padding:4px;box-shadow:inset 0 -1px 0 var(--gd-rule);}` +
    `${T} .rtt{width:44px;height:40px;border-radius:12px;display:grid;place-items:center;font:400 16px/24px var(--f-ui);color:var(--gd-ink2);}` +
    `${T} .rtt u{font:500 13px/16px var(--f-ui);text-underline-offset:2px;}${T} .rtt b{font-weight:650;}${T} .rtt em{font-style:italic;font-family:Georgia,serif;}` +
    `${T} .rtt[aria-pressed=true]{background:var(--gd-thumb);color:var(--gd-ink);box-shadow:inset 0 0 0 1px var(--gd-edge);}` +
    `@media (hover:hover){${T} .rtt:hover{color:var(--gd-ink);}}` +
    `${T} .ta{display:block;min-height:112px;max-height:240px;overflow:auto;}` +
    `${T} .ta .tiptap{box-sizing:border-box;min-height:112px;padding:12px 16px;font:400 16px/24px var(--f-ui);color:var(--gd-ink);overflow-wrap:anywhere;outline:0;}` +
    `${T} .ta b{font-weight:650;}${T} .ta a{color:var(--gd-ink);text-decoration:underline;text-underline-offset:2px;}` +
    `${T} .ta .eti-editor :is(ul,ol){margin:0;padding-left:24px;}${T} .ta .eti-editor ul{list-style:disc;}${T} .ta .eti-editor ol{list-style:decimal;}` +
    // The Link tool's form, between the toolbar and the text (ruling 2026-12-11).
    `${T} .rl{padding:12px 16px;box-shadow:inset 0 -1px 0 var(--gd-rule);}${T} .rla{display:flex;flex-direction:row;flex-wrap:wrap;gap:8px;margin-top:8px;}${T} .rla>*{flex:1 1 0;}` +
    `${T} .fe{display:block;min-height:16px;margin-top:6px;font:500 13px/16px var(--f-ui);color:var(--gd-flag);}` +
    `${T} .row2{display:flex;flex-direction:row;gap:8px;margin-top:24px;}${T} .row2>*{flex:1;}` +
    // Loading (6.1): the page's own blocks breathing; error (6.2): the note over the pane from 44 down.
    `@keyframes gdcp-breathe{to{opacity:.35;}}` +
    `${T} .sk i{display:block;border-radius:8px;background:var(--gd-field);animation:gdcp-breathe 1.3s ease-in-out infinite alternate;}` +
    `${T} .note{position:absolute;inset:44px 0 0;display:flex;}` +
    // The arrival (7.1): each block rises in at its own delay; the reduced pane only fades (7.9).
    `@keyframes gdcp-rise{from{transform:translateY(var(--dy,12px));opacity:0;}}` +
    `${T} .rise{animation:gdcp-rise 492ms var(--sp-lay) var(--dl,0ms) both;}` +
    `@keyframes gdcp-fade{from{opacity:0;}}` +
    `${T}.rm .card2{animation:gdcp-fade 120ms linear both;}` +
    // Reduced motion, another client in place: the content is replaced at once (7.4).
    `${T}.rm.sw .card2{animation:none;}` +
    `${T}.rm .rise,${T}.rm .step.deal{animation:none;}${T}.rm .step,${T}.rm .strip,${T}.rm .secw,${T}.rm .kind,${T}.rm .peek{transition-duration:120ms;}` +
    `${T}.rm .roll .r-in{animation:gdcp-fade 120ms linear both;}${T}.rm .roll .r-out{animation:gdcp-gone 120ms linear both;}` +
    `${T}.rm .s-row,${T}.rm .pl-b.go{transition-duration:120ms,0s;}` +
    `@media (prefers-reduced-motion:reduce){${T} .rise,${T} .step.deal{animation:none;}}` +
    // The menu (5.11, shared 9.25): the sheet's place on the phone.
    `${T} .scrim{position:fixed;inset:0;z-index:50;background:var(--gd-scrim);opacity:0;transition:opacity 240ms;}` +
    `${T} .scrim.on{opacity:1;}` +
    `${T} .scrim.cut{transition:none;}` +
    `${T} .menu{position:fixed;z-index:51;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom,0px) + 8px);max-width:504px;margin:0 auto;` +
    `opacity:0;visibility:hidden;transform:translateY(56px);transition:transform 180ms cubic-bezier(.5,0,.9,.4),opacity 180ms,visibility 0s 180ms;}` +
    `${T} .menu-g{padding:8px;overflow:auto;max-height:calc(100vh - env(safe-area-inset-top,0px) - 32px);}` +
    `${T} .menu.on{opacity:1;visibility:visible;transform:none;transition:transform 400ms var(--out),opacity 240ms;}` +
    `${T} .mi{display:flex;flex-direction:row;align-items:center;gap:12px;width:100%;min-height:48px;padding:6px 16px;border-radius:24px;text-align:left;font:500 16px/20px var(--f-ui);color:var(--gd-ink);text-decoration:none;}` +
    `${T} .mi:focus-visible{outline-offset:-2px;}` +
    `${T} .mi small{display:block;font:400 12px/16px var(--f-ui);color:var(--gd-ink2);}` +
    `${T} .mi .spin{flex:none;width:20px;height:20px;border-radius:50%;border:2px solid var(--gd-rule);border-top-color:var(--gd-ink);animation:gd-cp-spin 800ms linear infinite;}` +
    `@keyframes gd-cp-spin{to{transform:rotate(360deg);}}` +
    `@media (prefers-reduced-motion:reduce){${T} .mi .spin{animation-duration:3s;}}` +
    `${T} .mi[aria-disabled=true]{color:var(--gd-ink2);cursor:default;}` +
    `@media (hover:hover){${T} .mi:not([aria-disabled=true]):hover{background:var(--gd-hover);}}` +
    `@media (max-width:359px){${T} .secs [role=button] *{font-size:12px!important;}}` +
    // From 1024 (3.2, 3.3).
    `@media (min-width:1024px){` +
    `${T}.cov .s-row,${T}.cov .pl-b.go{opacity:0;visibility:hidden;transition:opacity var(--t-move),visibility 0s var(--t-move);}` +
    // Doubled to beat the base rule's `.gd-cp.gd-cp`: text 32 from the pane's edge (3.2), as the file draws it.
    `${T}${T}{--in:20px;}` +
    // The roster beside the pane stays usable (3.2): only the pane, the open menu and its scrim take the pointer.
    `${T}{pointer-events:none;}${T} .card2,${T} .menu.on,${T} .scrim.on{pointer-events:auto;}` +
    `${T} .card2{inset:${d.top}px ${d.compactEnd}px 24px ${d.compactStart}px;}` +
    `${T} .strip{padding:0 24px;}` +
    `${T} .secw{margin-top:12px;padding:4px 32px 12px;}` +
    `${T} .well{padding:16px;}${T} .well.flat{padding:4px 16px;}` +
    `${T} .menu{left:auto;right:var(--end);top:var(--top);bottom:auto;width:280px;margin:0;transform:scale(.94);transform-origin:100% 0;}` +
    `${T} .scrim{background:transparent;}` +
    // Opened from "No client selected" (owner, 2026-12-10): the pane fades in over 240 ms as the note fades out,
    // the rises and the deal inside it as on any arrival; closing is the reverse. Reduced motion: 120 ms.
    `${T}:not(.rm):not(.sw) .card2{animation:gdcp-fade ${GD_MS.move}ms linear both;}` +
    `@keyframes gdcp-out{to{opacity:0;}}` +
    `${T}${T}.cl .card2{animation:gdcp-out ${GD_MS.move}ms linear both;}` +
    `${T}${T}.rm.cl .card2{animation-duration:${GD_MS.reduced}ms;}` +
    `${T} .mi{min-height:44px;border-radius:16px;}` +
    `${T} .pl-b{flex:0 1 280px;}` +
    // Layout v3 (5.6, 5.7, 5.9): the details runs in columns of at least 300, Plan's wells side by side when two fit,
    // a note's lines and "No notes yet." at most 640 wide, "Add note" 280 wide.
    `${T} .kvw{columns:300px;column-gap:32px;}` +
    `${T} .pl2{grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));align-items:start;}` +
    `${T} .tl .nb,${T} .none{max-width:640px;}` +
    `${T} .addn{width:280px;}` +
    // The desktop sheet holds its buttons at its foot (5.12).
    `${T} .row2{margin-top:auto;padding-top:24px;}` +
    `}` +
    `@media (min-width:1024px) and (max-width:1279px){${T} .card2{right:max(${d.compactEnd}px,calc(100% - ${d.compactStart + d.maxWidth}px));}}` +
    `@media (min-width:1280px){` +
    `${T} .card2{left:${d.start}px;right:max(${d.end}px,calc(100% - ${d.start + d.maxWidth + d.end}px));}` +
    `${T} .nm{font-size:40px;line-height:48px;}${T} .num{font-size:56px;line-height:56px;}` +
    `}` +
    clientPageProgressCss(T) +
    clientPageSkeletonCss(T)
  );
};
