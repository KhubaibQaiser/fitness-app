import { gdFontFace } from '@gymos/ui';

const line = {
  display: 'flex',
  flexDirection: 'row',
  gap: 10,
  alignItems: 'flex-start',
  fontFamily: gdFontFace('ui', 400).fontFamily,
  fontWeight: 400,
  color: 'var(--gd-ink)',
  textWrap: 'pretty',
};

export const GD_FAILURE_LINE = {
  dialog: { line: { ...line, marginTop: 10, fontSize: 15, lineHeight: '22px' }, discTop: -3 },
  sheet: { line: { ...line, marginTop: 12, fontSize: 14, lineHeight: '20px' }, discTop: -4 },
};
