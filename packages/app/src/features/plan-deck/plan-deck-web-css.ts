import { cssBezier, GD_BEZIER, GD_MS, gdFontFace } from '@gymos/ui';
import { planDeckEditCss } from './plan-deck-edit-css';
import { planDeckSaveCss } from './plan-deck-save-css';

export const PLAN_DECK_STYLE_HREF = 'gd-plan-deck';

/**
 * The desktop pane (3.2, O346 item 2): from where the shell's content starts (`--pl-start`, set by the ground from
 * `useGdContentStart()`: 248, or 96 beside the compact sidebar) to 16 from the right, at most the 1,176 drawn at 1440.
 */
export const PLAN_PANE = { edge: 16, maxWidth: 1176, column: 520 } as const;

/**
 * Web: the Plan screen's stylesheet (docs/revamp/design/plan/design.md 3 to 9), the approved prototype's rules
 * scoped under `.gd-pl`, reading only the `--gd-*` tokens. Glass is the shared `gd-glass` recipe; the sheet is
 * the shared one. Logical sides throughout, so right to left mirrors.
 */
export const planDeckWebCss = (): string => {
  const T = '.gd-pl';
  const P = PLAN_PANE;
  const out = cssBezier(GD_BEZIER.out);
  return (
    // Doubled, so the root's place beats the atomic classes of the View it is drawn on.
    `${T}${T}{--out:${out};--f-ui:${gdFontFace('ui', 400).fontFamily};--f-display:${gdFontFace('display', 650).fontFamily};` +
    `--wellbox:inset 0 2px 4px -1px var(--gd-well-sh),inset 0 -1px 0 var(--gd-well-lo),0 1px 0 var(--gd-well-lip);--in:12px;` +
    `position:absolute;inset:0;overflow:clip;color:var(--gd-ink);font:400 16px/24px var(--f-ui);}` +
    `${T} *{box-sizing:border-box;}${T} p,${T} h1,${T} ul,${T} dl,${T} dd{margin:0;}${T} ul{padding:0;list-style:none;}` +
    `${T} :where(button.rnd,button.op,button.lnk,button.act,button.vr){all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent;}` +
    `${T} .sr{position:absolute;width:1px;height:1px;margin:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap;}` +
    `${T} :focus-visible{outline:2px solid var(--gd-focus);outline-offset:-3px;}` +
    // The light behind the glass (3.6, shared 2.4): one pool per kind, crossfading over 500 ms.
    `${T} .need{position:absolute;inset:-48px;pointer-events:none;}` +
    `${T} .need i{position:absolute;inset:-14% -34% -24%;border-radius:50%;opacity:0;transition:opacity 500ms linear;}` +
    `${T} .need .k-flag{background:radial-gradient(closest-side,var(--gd-pcm-flag),transparent);}` +
    `${T} .need .k-over{background:radial-gradient(closest-side,var(--gd-pcm-over),transparent);}` +
    `${T} .need .k-draft{background:radial-gradient(closest-side,var(--gd-pcm-draft),transparent);}` +
    `${T} .need .k-clear{background:radial-gradient(closest-side,var(--gd-pcm-clear),transparent);}` +
    `${T} .need[data-kind=flag] .k-flag,${T} .need[data-kind=over] .k-over,${T} .need[data-kind=draft] .k-draft{opacity:var(--gd-need-a);}` +
    `${T} .need[data-kind=clear] .k-clear{opacity:calc(var(--gd-need-a)*.7);}` +
    // The pane (3.1): the client page's on the phone; the 520 app column from 768 (3.4).
    `${T} .pane{position:absolute;inset:calc(env(safe-area-inset-top,0px) + 8px) 16px calc(env(safe-area-inset-bottom,0px) + 92px);overflow:hidden;display:flex;flex-direction:column;}` +
    `${T} .c-in{flex:1 1 auto;min-height:0;overflow:hidden auto;scrollbar-width:none;overscroll-behavior:contain;padding:0 12px 12px;}` +
    `${T} .c-in::-webkit-scrollbar{display:none;}` +
    `${T} .in{margin-inline:var(--in);}` +
    // The strip (5.1, shared 9.21, 9.22): Back and the peek, which always shows; the stuck look past 56 (4).
    `${T} .strip{position:sticky;top:0;z-index:6;height:44px;display:flex;flex-direction:row;align-items:center;margin:0 -12px;padding:0 16px;font-size:14px;line-height:20px;` +
    `transition:background-color ${GD_MS.move}ms,box-shadow ${GD_MS.move}ms;}` +
    `${T} .stuck .strip{background:var(--gd-bar);-webkit-backdrop-filter:blur(22px) saturate(1.6);backdrop-filter:blur(22px) saturate(1.6);box-shadow:0 1px 0 var(--gd-edge),0 16px 24px -20px var(--gd-lift-sh);}` +
    `${T} .rnd{position:relative;flex:none;width:44px;height:44px;display:grid;place-items:center;color:var(--gd-ink);border-radius:50%;margin-inline:-8px 4px;}` +
    `${T} .rnd>span{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;background:var(--gd-field);box-shadow:inset 0 1px 0 var(--gd-edge-lo),inset 0 0 0 1px var(--gd-edge);}` +
    `${T} .rnd:focus-visible{outline-offset:-6px;}` +
    `${T} .peek{flex:1;min-width:0;display:flex;flex-direction:row;align-items:center;gap:8px;white-space:nowrap;}` +
    `${T} .peek b{font:650 16px/20px var(--f-display);color:var(--gd-ink);letter-spacing:-.01em;min-width:0;overflow:hidden;text-overflow:ellipsis;}` +
    `${T} .peek span{flex:none;font:400 14px/20px var(--f-ui);color:var(--gd-ink2);}` +
    // The safety line (5.2).
    `${T} .care{display:flex;flex-direction:row;align-items:flex-start;gap:6px;margin-top:8px;font:500 14px/20px var(--f-ui);color:var(--gd-flag);}` +
    `${T} .care>div{margin-top:2px;flex:none;}` +
    // The head (5.3).
    `${T} .pl-h{display:flex;flex-direction:row;flex-wrap:wrap;align-items:center;gap:8px;min-height:32px;margin-top:8px;}` +
    `${T} .pl-h h1{font:650 28px/32px var(--f-display);letter-spacing:-.02em;min-width:0;overflow-wrap:anywhere;color:var(--gd-ink);}` +
    `${T} .cap{color:var(--gd-ink2);font:400 14px/20px var(--f-ui);}` +
    `${T} .pl-h .cap{margin-inline-start:auto;text-align:end;}` +
    `${T} .chip{flex:none;display:inline-flex;align-items:center;gap:6px;height:24px;padding-inline:8px 10px;border-radius:12px;font:500 12px/16px var(--f-ui);font-style:normal;background:var(--gd-thumb);` +
    `box-shadow:inset 0 1px 0 var(--gd-edge-lo),inset 0 0 0 1px var(--gd-edge),0 1px 2px var(--gd-well-sh);}` +
    `${T} .chip i{width:6px;height:6px;border-radius:50%;background:currentColor;}` +
    `${T} .chip.off i{background:none;box-shadow:inset 0 0 0 1.5px currentColor;}${T} .chip.flg{color:var(--gd-flag);}` +
    `${T} .metric{display:flex;flex-direction:row;align-items:baseline;flex-wrap:wrap;gap:0 8px;margin-top:16px;}` +
    `${T} .metric+.cap{margin-top:4px;}` +
    `${T} .num{font:650 48px/48px var(--f-display);letter-spacing:-.03em;font-variant-numeric:tabular-nums;}` +
    `${T} .unit{font:650 20px/24px var(--f-display);}` +
    `${T} .mbar{display:flex;flex-direction:row;gap:2px;height:8px;margin-top:16px;border-radius:4px;overflow:hidden;}` +
    `${T} .mbar i,${T} .mac i{display:block;background:color-mix(in srgb,var(--gd-ink) var(--a),transparent);}` +
    `${T} .mbar i{flex-basis:0;}` +
    `${T} .mac{display:flex;flex-direction:row;flex-wrap:wrap;gap:4px 16px;margin-top:10px;font:400 14px/20px var(--f-ui);white-space:normal;color:var(--gd-ink2);}` +
    `${T} .mac span{display:flex;flex-direction:row;align-items:center;gap:6px;}` +
    `${T} .mac i{width:8px;height:8px;border-radius:2px;}${T} .mac b{color:var(--gd-ink);font-weight:500;}` +
    `${T} .pl-w{display:block;margin-top:16px;font:400 16px/24px var(--f-ui);color:var(--gd-ink2);max-width:44ch;text-wrap:pretty;}` +
    `${T} .pl-w.ln{margin-top:8px;}${T} .pl-w.ln,${T} .arrive{animation:gdpl-rise ${GD_MS.card}ms var(--out) both;}` +
    `${T} .pl-w.al{display:flex;flex-direction:row;gap:8px;color:var(--gd-over);font-weight:500;}` +
    `${T} .pl-w.al>span,${T} .care>span{color:inherit;}${T} .pl-w.al>div{flex:none;margin-top:4px;}` +
    // The option sheet's Done (5.8).
    `${T} .act{height:56px;border-radius:16px;display:flex;align-items:center;justify-content:center;gap:8px;font:500 16px/24px var(--f-ui);white-space:nowrap;padding:0 16px;color:var(--gd-ink);` +
    `transition:transform ${GD_MS.release}ms ${cssBezier(GD_BEZIER.controlFallback)};}` +
    `${T} .act:active{transform:scale(.96);transition-duration:${GD_MS.press}ms;transition-timing-function:ease-out;}` +
    `${T} .act:focus-visible{outline-offset:-4px;}` +
    `${T} .quiet{background:var(--gd-field);box-shadow:inset 0 0 0 1px var(--gd-rule);}` +
    // A failed PDF download, said under its More row (17.4).
    `${T} .pl-e{margin:4px 16px 0;font:500 13px/16px var(--f-ui);color:var(--gd-flag);}` +
    // The page's regions (3.1, 3.2).
    `${T} .r-main,${T} .r-side{display:flex;flex-direction:column;gap:8px;margin-top:20px;}` +
    // A meal (5.4) and its option rows (5.5).
    `${T} .meal+.meal{margin-top:12px;}` +
    `${T} .m-h{display:flex;flex-direction:row;align-items:baseline;gap:8px;min-height:24px;margin-bottom:6px;}` +
    `${T} .m-h b{font:650 18px/24px var(--f-display);letter-spacing:-.01em;}` +
    `${T} .well{flex:none;border-radius:16px;padding:12px 16px;background:var(--gd-well);box-shadow:var(--wellbox);}` +
    `${T} .well.flat{padding:4px 16px;}` +
    // v5 (17.6, O417): the option row, the compact range control sized to its letters, no rule line, 6 above the option.
    `${T} .sw5{display:flex;flex-direction:row;flex-wrap:wrap;align-items:center;gap:0 16px;min-height:44px;padding-top:4px;}` +
    `${T} .sw5+.op{padding-top:6px;}` +
    `${T} .tabs{--fade-l:0px;--fade-r:0px;min-width:0;max-width:calc(100% + 32px);margin:-10px -16px;padding:10px 16px;overflow-x:auto;overscroll-behavior-x:contain;scroll-behavior:smooth;scroll-padding:0 56px;scrollbar-width:none;mask-image:linear-gradient(90deg,transparent,#000 var(--fade-l),#000 calc(100% - var(--fade-r)),transparent);}` +
    `${T} .tabs::-webkit-scrollbar{display:none;}${T} .tabs>*{width:max-content;}` +
    `${T} .tabs.more-l{--fade-l:40px;}${T} .tabs.more-r{--fade-r:40px;}` +
    // The chosen option (17.6): its figure against its target and mark on one line, then its foods one per line with
    // the amount in its own column (no letter disc, no indent); the change marks of a draft sit on the food (9.55).
    `${T} .op{width:100%;display:flex;flex-direction:column;gap:8px;padding:12px 0 14px;text-align:start;border-radius:10px;font:400 14px/20px var(--f-ui);color:var(--gd-ink);}` +
    `${T} .op:focus-visible{outline-offset:2px;}` +
    `${T} .op .oh{display:flex;flex-direction:row;align-items:center;gap:12px;min-height:28px;}` +
    `${T} .op .kc{font-weight:650;font-size:15px;font-variant-numeric:tabular-nums;}` +
    `${T} .op .kc small{font:400 13px/20px var(--f-ui);color:var(--gd-ink2);}` +
    `${T} .op .mk{display:flex;flex-direction:row;align-items:center;gap:4px;margin-inline-start:auto;font:500 12px/16px var(--f-ui);color:var(--gd-ink2);white-space:nowrap;}` +
    `${T} .op.ov .mk{color:var(--gd-over);}${T} .op.bad .mk{color:var(--gd-flag);}` +
    `${T} .op .fg{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:6px 12px;}` +
    `${T} .op .fa{color:var(--gd-ink2);font-variant-numeric:tabular-nums;text-align:end;white-space:nowrap;}` +
    `${T} .op .fn{font-weight:500;min-width:0;text-wrap:pretty;}` +
    `${T} .op .fa.ch{justify-self:end;align-self:start;padding:0 6px;margin-inline-end:-6px;border-radius:7px;color:var(--gd-ink);background:color-mix(in srgb,var(--gd-draft) 16%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--gd-draft) 30%,transparent);}` +
    `${T} .op .fg small{font:500 12px/16px var(--f-ui);color:var(--gd-ink2);margin-inline-start:6px;white-space:nowrap;}` +
    `${T} .op .fg small.dl{color:var(--gd-draft);}` +
    `${T} .op .fg s{color:var(--gd-ink2);text-decoration-thickness:1.5px;}` +
    `${T} .op .al{display:block;font:500 13px/18px var(--f-ui);color:var(--gd-flag);}` +
    // Switching options (17.11): the new one slides 12 px in from the side its letter lies on, 240 ms `out`.
    `@keyframes gdpl-swr{from{opacity:0;transform:translateX(12px);}}@keyframes gdpl-swl{from{opacity:0;transform:translateX(-12px);}}` +
    `${T} .op.in-r{animation:gdpl-swr ${GD_MS.move}ms var(--out);}${T} .op.in-l{animation:gdpl-swl ${GD_MS.move}ms var(--out);}` +
    `[dir=rtl] ${T} .op.in-r{animation-name:gdpl-swl;}[dir=rtl] ${T} .op.in-l{animation-name:gdpl-swr;}` +
    `@media (hover:hover){${T} .op:hover .fn{text-decoration:underline;text-underline-offset:3px;text-decoration-color:var(--gd-rule);}}` +
    // The side's wells (5.6): key-value rows.
    `${T} .kv>div,${T} .kv>li{display:flex;flex-direction:row;align-items:center;justify-content:space-between;gap:16px;min-height:36px;padding:8px 0;font:400 14px/20px var(--f-ui);border-top:1px solid var(--gd-rule);}` +
    `${T} .kv>:first-child{border-top:0;}${T} .kv dt,${T} .kv li>span{color:var(--gd-ink2);flex:none;}${T} .kv dd,${T} .kv li>b{margin-inline-start:auto;color:var(--gd-ink);font-weight:500;min-width:0;text-align:end;text-wrap:pretty;}` +
    `${T} .lnk{position:relative;display:inline-flex;align-items:center;gap:6px;min-height:28px;font:500 13px/20px var(--f-ui);color:var(--gd-ink);border-radius:8px;}` +
    `${T} .lnk::after{content:"";position:absolute;inset:-8px;}${T} .lnk:focus-visible{outline-offset:3px;}` +
    // Versions (5.6, 17.5): a list well, its heading padded 8 at the top; each row the version and its dates.
    `${T} .gd-well.vw{padding:4px 16px;}${T} .vw .wh{padding-top:8px;}` +
    `${T} .vs{margin:0;padding:0;list-style:none;}${T} .vs li+li{border-top:1px solid var(--gd-rule);}` +
    `${T} .vr{display:flex;flex-direction:column;justify-content:center;padding:10px 0;min-height:60px;font:400 14px/20px var(--f-ui);}` +
    `${T} .vr b{display:flex;flex-direction:row;align-items:center;gap:8px;font-weight:500;}${T} .vr span{color:var(--gd-ink2);}` +
    `${T} button.vr{width:100%;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:0 12px;align-content:center;align-items:center;text-align:start;border-radius:10px;}${T} button.vr:focus-visible{outline-offset:2px;}` +
    `${T} button.vr>span{grid-column:1;}${T} button.vr>[aria-hidden]{grid-column:2;grid-row:1/span 2;color:var(--gd-ink2);}` +
    `@media (hover:hover){${T} button.vr:hover b{text-decoration:underline;text-underline-offset:3px;text-decoration-color:var(--gd-rule);}}` +
    `${T} .ver>*{flex:none;}${T} .ver .sh-h{margin-top:20px;}${T} .ver>.sh-h:first-child{margin-top:0;}${T} .ver .kv{margin-top:12px;}${T} .ver .ate{margin-top:0;}${T} .ver .kv .flg{color:var(--gd-flag);}` +
    `${T} .ate li{align-items:flex-start;}${T} .ate b>span{display:block;}${T} .ver .skel{margin-top:8px;}${T} .ver .skel i{height:36px;}${T} .ver .skel i+i{margin-top:8px;}` +
    `${T} .lg{display:flex;flex-direction:row;flex-wrap:wrap;gap:4px 16px;margin-top:10px;font:500 12px/16px var(--f-ui);color:var(--gd-ink2);}${T} .lg span{display:flex;flex-direction:row;align-items:center;gap:6px;}` +
    `${T} .lg i{width:18px;height:0;border-top:1.75px solid var(--gd-ink);}${T} .lg .l2{border-top:1.25px dashed var(--gd-ink2);}` +
    `${T} .adh{display:flex;flex-direction:row;gap:6px;align-items:flex-end;height:44px;margin-top:8px;}${T} .adh span{flex:1 1 0;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:4px;height:100%;font:500 11px/14px var(--f-ui);color:var(--gd-ink2);}` +
    `${T} .adh i{width:100%;border-radius:4px;background:color-mix(in srgb,var(--gd-ink) 55%,transparent);}` +
    `${T} .gd-well .hrow{display:flex;flex-direction:row;align-items:center;gap:12px;margin-bottom:8px;}${T} .gd-well .hrow .wh{margin:0;}` +
    // The in-flow notes (6, shared 9.27's `.mt`) and their fields (5.10's bordered field, O346 item 7).
    `${T} .mt{display:flex;flex-direction:column;align-items:center;text-align:center;padding:32px 16px 24px;}` +
    `${T} .mt h1{font:650 22px/28px var(--f-display);letter-spacing:-.02em;max-width:100%;overflow-wrap:anywhere;text-wrap:balance;color:var(--gd-ink);}` +
    `${T} .mt>p{margin-top:4px;font:400 15px/22px var(--f-ui);color:var(--gd-ink2);max-width:34ch;text-wrap:pretty;}` +
    `${T} .e-ic{margin-bottom:16px;}` +
    `${T} .mt .fx{width:100%;max-width:320px;margin-top:20px;text-align:start;}${T} .mt .fx.w{max-width:360px;margin-top:20px;}` +
    `${T} .fl{display:block;margin-bottom:6px;font:500 13px/16px var(--f-ui);color:var(--gd-ink2);}` +
    `${T} .req{font-style:normal;font-size:12px;color:var(--gd-ink2);margin-inline-start:6px;}` +
    `${T} .fld,${T} .ta{display:block;width:100%;border:0;border-radius:16px;background:var(--gd-field);box-shadow:inset 0 0 0 1px var(--gd-rule);font:400 16px/24px var(--f-ui);color:var(--gd-ink);outline:0;}` +
    `${T} .fld{height:52px;padding:0 16px;}${T} .ta{min-height:88px;padding:12px 16px;resize:none;}` +
    `${T} .fld:focus-visible,${T} .ta:focus-visible{box-shadow:inset 0 0 0 2px var(--gd-focus);}` +
    `${T} .fld::placeholder,${T} .ta::placeholder{color:var(--gd-placeholder);}` +
    `${T} .fh{margin-top:6px;font:400 12px/16px var(--f-ui);color:var(--gd-ink2);}` +
    `${T} .fe{min-height:16px;margin-top:6px;font:500 13px/16px var(--f-ui);color:var(--gd-flag);}` +
    // The file's `.mt p` rule also reaches the help line under the plan name (15/22, 4 above) and the error line's place.
    `${T} .mt .fh{margin-top:4px;font-size:15px;line-height:22px;}${T} .mt .fe{margin-top:4px;}` +
    `${T} .mt .go{margin-top:20px;}${T} .mt .lnk{margin-top:16px;}` +
    // Loading (6, shared 9.8) and generating (7.8, shared 9.56).
    `@keyframes gdpl-breathe{to{opacity:.35;}}` +
    `${T} .skel i{display:block;border-radius:8px;background:var(--gd-field);animation:gdpl-breathe 1.3s ease-in-out infinite alternate;}` +
    // The head's skeleton blocks take the loaded head's sizes (design 6): the same wrappers, fixed heights.
    `${T} .sk-n{width:40%;height:32px;}${T} .sk-c{width:72px;height:24px;border-radius:12px;}` +
    `${T} .sk-num{width:56%;height:48px;}${T} .sk-act{height:48px;}` +
    `${T} .sk-key{display:flex;flex-direction:column;gap:4px;margin-top:10px;}${T} .sk-key i{width:80%;height:20px;}` +
    `${T} .stage-l{color:var(--gd-ink);display:flex;flex-direction:row;align-items:center;gap:8px;margin-top:16px;font:500 16px/24px var(--f-ui);}` +
    `${T} .stage-l .dot{width:8px;height:8px;border-radius:50%;background:var(--gd-ink);animation:gdpl-breathe 600ms ease-in-out infinite alternate;}` +
    `${T} .roll{display:inline-block;position:relative;overflow:hidden;vertical-align:bottom;white-space:nowrap;height:24px;}` +
    `${T} .roll>span{display:block;}` +
    `@keyframes gdpl-rin{from{transform:translateY(100%);opacity:0;}}@keyframes gdpl-rout{from{transform:none;opacity:1;}to{transform:translateY(-100%);opacity:0;}}` +
    `${T} .roll .r-in{animation:gdpl-rin ${GD_MS.ui}ms var(--out) both;}` +
    `${T} .roll .r-out{position:absolute;inset-inline-start:0;top:0;animation:gdpl-rout ${GD_MS.ui}ms var(--out) both;}` +
    // The arrival (7.1): each top-level block rises in, 45 ms apart.
    `@keyframes gdpl-rise{from{opacity:0;transform:translateY(14px);}}` +
    `${T} .rise>*{animation:gdpl-rise ${GD_MS.card}ms var(--out) both;animation-delay:calc(var(--n,0)*45ms);}` +
    // The option sheet (5.8), inside the shared sheet.
    `.gd-pls{display:flex;flex-direction:column;flex:1 1 auto;min-height:0;}` +
    `.gd-pls *{box-sizing:border-box;}.gd-pls ul{margin:0;padding:0;list-style:none;}.gd-pls p{margin:0;}` +
    `.gd-pls .sh-b{margin-top:16px;margin-inline:-4px;padding-inline:4px;flex:1 1 auto;min-height:0;overflow:hidden auto;scrollbar-width:none;overscroll-behavior:contain;}.gd-pls .row2{flex:none;}` +
    `.gd-pls .it li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 12px;align-items:center;padding:10px 0;border-top:1px solid var(--gd-rule);}` +
    `.gd-pls .it li:first-child{border-top:0;}` +
    `.gd-pls .it b{font:500 15px/20px ${gdFontFace('ui', 400).fontFamily};min-width:0;text-wrap:pretty;}` +
    `.gd-pls .it em{font:500 14px/20px ${gdFontFace('ui', 400).fontFamily};font-variant-numeric:tabular-nums;text-align:end;}` +
    `.gd-pls .it .am{grid-column:1/-1;font:400 14px/20px ${gdFontFace('ui', 400).fontFamily};color:var(--gd-ink2);}` +
    `.gd-pls .it .cap{grid-column:1/-1;font:500 12px/16px ${gdFontFace('ui', 400).fontFamily};color:var(--gd-over);}` +
    `.gd-pls .it .al{grid-column:1/-1;font:500 12px/16px ${gdFontFace('ui', 400).fontFamily};color:var(--gd-flag);}` +
    `.gd-pls .tot{display:flex;flex-direction:row;align-items:baseline;justify-content:space-between;gap:12px;margin-top:12px;padding-top:12px;border-top:1px solid var(--gd-rule);}` +
    `.gd-pls .tot b{font:650 24px/28px ${gdFontFace('display', 650).fontFamily};letter-spacing:-.02em;font-variant-numeric:tabular-nums;white-space:nowrap;}` +
    `.gd-pls .tot>span{display:flex;flex-direction:row;align-items:center;gap:4px;font:400 13px/20px ${gdFontFace('ui', 400).fontFamily};color:var(--gd-ink2);}` +
    `.gd-pls .tot>span.ov{color:var(--gd-over);font-weight:500;}` +
    `.gd-pls .row2{display:flex;flex-direction:row;gap:8px;margin-top:24px;}.gd-pls .row2>*{flex:1 1 0;min-width:0;}` +
    // Reduced motion (7.10): no rise; transitions keep only opacity and colour, over 120 ms; nothing breathes.
    `${T}.rm .rise>*,${T}.rm .pl-w.ln,${T}.rm .arrive,${T}.rm .skel i,${T}.rm .stage-l .dot,${T}.rm .roll>span{animation:none;}` +
    `${T}.rm .tabs{scroll-behavior:auto;}` +
    `${T}.rm .op.in-r,${T}.rm .op.in-l{animation:none;}` +
    // The outgoing word rests hidden only at its animation's end: with no roll it leaves at once (7.10).
    `${T}.rm .roll .r-out{display:none;}` +
    `${T}.rm .strip{transition-duration:${GD_MS.reduced}ms;}${T}.rm .act:active{transform:none;opacity:.8;}` +
    `@media (prefers-reduced-motion:reduce){${T} .rise>*,${T} .pl-w.ln,${T} .arrive,${T} .skel i,${T} .stage-l .dot,${T} .op.in-r,${T} .op.in-l{animation:none;}}` +
    `@media (max-width:359px){${T} .pl-h h1{font-size:24px;line-height:28px;}${T} .num{font-size:40px;line-height:40px;}}` +
    `@media (min-width:768px) and (max-width:1023px){${T} .pane{inset-inline:max(${P.edge}px,calc(50% - ${P.column / 2 - P.edge}px));}}` +
    // From 1024 (3.2, 3.3): the sidebar shell's column.
    `@media (min-width:1024px){` +
    `${T}${T}{--in:20px;}` +
    `${T} .pane{inset:${P.edge}px max(${P.edge}px,calc(100% - var(--pl-start) - ${P.maxWidth}px)) ${P.edge}px var(--pl-start);}` +
    `${T} .c-in{padding:0 12px 24px;}` +
    `${T} .strip{height:56px;padding:0 24px;}` +
    `${T} .peek b{font-size:18px;line-height:24px;}` +
    `${T} .pl-h h1{font-size:36px;line-height:40px;}${T} .num{font-size:56px;line-height:56px;}` +
    `${T} .sk-n{height:40px;}${T} .sk-num{height:56px;}${T} .sk-act{height:24px;}${T} .sk-key i+i{display:none;}` +
    `${T} .m-h b{font-size:20px;}` +
    `${T} .well{padding:16px;}${T} .well.flat{padding:4px 16px;}` +
    // The meals in one column at every width (O401), 20 apart.
    `${T} .meals{display:flex;flex-direction:column;align-items:stretch;gap:20px;}` +
    `${T} .meal+.meal{margin-top:0;}` +
    `.gd-pls .row2{margin-top:auto;padding-top:24px;}` +
    // v5 (17.2, O416): the head and the meals on the left, the details on the right, 300 wide, then 360 from 1280.
    `${T} .pg{display:grid;grid-template-columns:minmax(0,1fr) 300px;column-gap:24px;align-items:start;}` +
    `${T} .pg>.hd,${T} .pg>.r-main{grid-column:1;}` +
    `${T} .pg>.r-side{grid-column:2;grid-row:1/span 3;margin-top:16px;}` +
    `${T} .pg>.full{grid-column:1/-1;}` +
    `}` +
    `@media (min-width:1280px){${T} .pg{grid-template-columns:minmax(0,1fr) 360px;}}` +
    planDeckEditCss() +
    planDeckSaveCss()
  );
};
