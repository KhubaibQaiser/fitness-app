import { gdFontFace } from '@gymos/ui';

export const BODY_FAT_ESTIMATE_STYLE_HREF = 'body-fat-estimate';

const UI = gdFontFace('ui', 400).fontFamily;

export const bodyFatEstimateWebCss = (): string => {
  const R = '.bf-est';
  return (
    `${R}{display:flex;flex-direction:row;align-items:center;justify-content:space-between;gap:12px;min-height:52px;margin-top:8px;padding:8px 0 0;border-top:1px solid var(--gd-rule);color:var(--gd-ink);}` +
    `${R} .bf-l{flex:0 1 auto;min-width:0;}` +
    `${R} .bf-t{display:block;font:500 16px/20px ${UI};}` +
    `${R} .bf-s{display:block;font:400 12px/16px ${UI};color:var(--gd-ink2);}` +
    `${R} .bf-v{flex:none;font:650 16px/20px ${UI};white-space:nowrap;}` +
    `${R} .bf-v.no{font:400 14px/20px ${UI};color:var(--gd-ink2);}`
  );
};
