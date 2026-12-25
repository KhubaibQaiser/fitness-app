import { gdFontFace, gdVar } from '@gymos/ui';

export const TODAY_NOTE_STYLE_HREF = 'gd-today-note';

export const todayNoteWebCss = (): string => {
  const T = '.gd-today-note';
  return (
    `${T} .nb{font:400 14px/20px ${gdFontFace('ui', 400).fontFamily};color:${gdVar('ink')};overflow-wrap:anywhere;}` +
    `${T}.one :is(.nb,.et-view){display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:1;overflow:hidden;}` +
    `${T} .nb :is(p,ul,ol){margin:0;}${T} .nb b{font-weight:650;}` +
    `${T} .nb a{color:${gdVar('ink')};text-decoration:underline;text-underline-offset:2px;cursor:pointer;}` +
    `${T} .nb a:focus-visible{outline:2px solid ${gdVar('focus')};outline-offset:2px;border-radius:2px;}` +
    `${T} .nb .na{display:block;position:sticky;bottom:0;pointer-events:none;width:fit-content;margin:4px -8px 0;padding:2px 8px;border-radius:8px;background-color:${gdVar('solidMidNear')};font:inherit;color:${gdVar('ink2')};overflow-wrap:anywhere;}${T} .nb .na:empty{display:none;}` +
    `${T} .nb .et-view :is(ul,ol){padding-left:20px;}${T} .nb .et-view ul{list-style:disc;}${T} .nb .et-view ol{list-style:decimal;}` +
    `${T} .nb .et-view :is(ul,ol)>li{display:list-item;position:static;padding-left:0;}${T} .nb .et-view :is(ul,ol)>li::before{content:none;}`
  );
};
