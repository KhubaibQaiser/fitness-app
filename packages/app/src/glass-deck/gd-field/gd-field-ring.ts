import { GD_FORM } from '@gymos/ui';

export const gdFieldRing = (color: string): object => ({
  outlineStyle: 'solid',
  outlineWidth: GD_FORM.field.focusRing,
  outlineOffset: GD_FORM.field.focusRingOffset,
  outlineColor: color,
});
