import { GD_MS, gdFontFace } from '@gymos/ui';

const UI = gdFontFace('ui', 400).fontFamily;

export const GD_WELL_STYLE_HREF = 'gd-well';

/**
 * Web: a well in a pane and the lines inside it (shared 4, 9.27, 9.35, 9.42): the heading, a value line, a
 * slider's ends, a helper line that can become a warning, a small label, and the waiting look. 16 padding from
 * 1024 (Tools 5.4).
 */
export const gdWellWebCss = (): string => {
  const W = ':where(section).gd-well';
  return (
    `${W}{display:block;border-radius:16px;padding:12px 16px;background:var(--gd-well);box-shadow:inset 0 2px 4px -1px var(--gd-well-sh),inset 0 -1px 0 var(--gd-well-lo),0 1px 0 var(--gd-well-lip);min-width:0;}` +
    `${W} .wh{display:flex;flex-direction:row;align-items:center;gap:6px;min-height:20px;margin:0 0 4px;font:500 12px/16px ${UI};color:var(--gd-ink2);}` +
    `${W} .wh .req{font-style:normal;font-weight:600;color:var(--gd-flag);margin-left:-3px;}` +
    `:where(section.gd-well button.wact){all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent;}` +
    `${W} .wact{position:relative;display:inline-flex;flex:none;align-items:center;min-height:28px;margin-inline-start:auto;padding:0 12px;border-radius:10px;background:var(--gd-field);box-shadow:inset 0 0 0 1px var(--gd-rule);font:500 13px/20px ${UI};color:var(--gd-ink);}` +
    `${W} .wact::after{content:"";position:absolute;inset:-8px;}${W} .wact:focus-visible{outline-offset:3px;}` +
    `${W} .vl{display:block;margin-top:10px;font:500 16px/20px ${UI};color:var(--gd-ink);text-wrap:pretty;}` +
    `${W} .wh+.vl{margin-top:4px;}` +
    `${W} .vl .sec{color:var(--gd-ink2);font-weight:400;}` +
    `${W} .sub{display:block;margin:14px 0 6px;font:500 12px/16px ${UI};color:var(--gd-ink2);}` +
    `${W} .ends{display:flex;flex-direction:row;justify-content:space-between;gap:12px;font:400 12px/16px ${UI};color:var(--gd-ink2);transition:opacity ${GD_MS.move}ms;}` +
    `${W} .hlp{display:block;margin-top:8px;font:400 12px/16px ${UI};color:var(--gd-ink2);text-wrap:pretty;}` +
    `${W} .hlp.c{display:flex;flex-direction:row;gap:6px;font:500 14px/20px ${UI};}` +
    `${W} .hlp .ic{margin-top:2px;flex:none;}` +
    `${W} .ch{transition:opacity ${GD_MS.move}ms;}` +
    `${W} .off{opacity:.4;pointer-events:none;}` +
    // The Goal part's value line is 14/20 on the phone, 16/20 from 1024 (9.42).
    `${W} .vl.pv{font-size:14px;}` +
    `@media (min-width:1024px){${W}{padding:16px;}${W} .vl.pv{font-size:16px;}}`
  );
};
