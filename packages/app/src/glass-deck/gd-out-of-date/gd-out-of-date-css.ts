import { GD_MS, gdFontFace } from '@gymos/ui';

export const GD_OUT_OF_DATE_STYLE_HREF = 'gd-out-of-date';

export const gdOutOfDateCss = (): string => {
  const M = '.gd-ood';
  const ui = gdFontFace('ui', 400).fontFamily;
  return (
    `${M}{display:flex;flex:none;margin-inline-start:auto;outline:none;}` +
    `${M} .m{display:inline-flex;align-items:center;gap:6px;font:500 13px/20px ${ui};color:var(--gd-ink);white-space:nowrap;opacity:0;transition:opacity ${GD_MS.move}ms;}` +
    `${M} .m.on{opacity:1;}` +
    `${M} :where(button){all:unset;}` +
    `${M} .try{position:relative;flex:none;margin-inline-start:4px;border-radius:6px;font:650 13px/20px ${ui};color:var(--gd-ink);text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px;cursor:pointer;-webkit-tap-highlight-color:transparent;}` +
    `${M} .try::after{content:"";position:absolute;inset:-12px -8px;}` +
    `${M} .try:focus-visible{outline:2px solid var(--gd-focus);outline-offset:2px;}` +
    `${M} .try[aria-disabled=true]{text-decoration:none;color:var(--gd-ink2);cursor:default;}`
  );
};
