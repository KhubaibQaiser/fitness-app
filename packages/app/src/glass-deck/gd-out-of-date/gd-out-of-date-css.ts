import { GD_MS, gdFontFace } from '@gymos/ui';

export const GD_OUT_OF_DATE_STYLE_HREF = 'gd-out-of-date';

const ONE_LINE_PX = 164.2;
const TWO_LINES_PX = 96.3;

export const gdOutOfDateCss = (): string => {
  const M = '.gd-ood';
  const ROW = `.gd-well .hrow:has(>${M})`;
  const ui = gdFontFace('ui', 400).fontFamily;
  const discAlone = (at: string) => `${at} .one{display:none;}${at} .dot{display:grid;}`;
  return (
    `.gd-well:has(>.hrow>${M}){container:gd-part/inline-size;}` +
    `${ROW}{flex-wrap:wrap;justify-content:space-between;}` +
    `${M}{display:flex;flex:none;outline:none;}` +
    `${M}:not(:has(.m)){position:absolute;}` +
    `${M} .m{display:flex;opacity:0;transition:opacity ${GD_MS.move}ms;}` +
    `${M} .m.on{opacity:1;}` +
    `${M} .one{display:inline-flex;align-items:center;gap:6px;font:500 13px/20px ${ui};color:var(--gd-ink);white-space:nowrap;}` +
    `${M} :where(button){all:unset;}` +
    `${M} .try{position:relative;flex:none;margin-inline-start:4px;border-radius:6px;font:650 13px/20px ${ui};color:var(--gd-ink);text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px;cursor:pointer;-webkit-tap-highlight-color:transparent;}` +
    `${M} .try::after{content:"";position:absolute;inset:-12px -8px;}` +
    `${M} .try[aria-disabled=true]{text-decoration:none;color:var(--gd-ink2);cursor:default;}` +
    `${M} .dot{display:none;position:relative;border-radius:50%;cursor:pointer;-webkit-tap-highlight-color:transparent;}` +
    `${M} .dot::after{content:"";position:absolute;inset:-12px;}` +
    `${M} .dot[aria-disabled=true]{opacity:.5;cursor:default;}` +
    `${M} button:focus-visible{outline:2px solid var(--gd-focus);outline-offset:2px;}` +
    `@container gd-part (width < ${ONE_LINE_PX}px){` +
    `${M}:has(.m){flex-basis:100%;}` +
    `${M} .one{display:inline-grid;grid-template-columns:20px auto;gap:0 6px;justify-content:start;}` +
    `${M} .try{grid-column:2;margin-inline-start:0;justify-self:start;}}` +
    `@container gd-part (width < ${TWO_LINES_PX}px){` +
    `${ROW}{flex-wrap:nowrap;}${ROW} .wh{min-width:0;}` +
    `${M}:has(.m){flex-basis:auto;}` +
    `${discAlone(M)}}` +
    `:where(:has(>${M}.bare)){position:relative;}` +
    `${M}.bare{position:absolute;top:-6px;inset-inline-end:-6px;}` +
    discAlone(`${M}.bare`)
  );
};
