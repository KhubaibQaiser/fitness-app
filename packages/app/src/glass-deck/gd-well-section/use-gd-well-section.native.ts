import type { TextStyle, ViewStyle } from 'react-native';
import { GD_RADIUS, useGdColors } from '@gymos/ui';
import { gdText } from '../gd-text';
import { useGdWellShadow } from './use-gd-well-shadow.native';

/** Native: the well's and its heading's styles, in the app's mode (`gd-well-web-css.ts` is web's). */
export const useGdWellSection = (withAction: boolean) => {
  const c = useGdColors();
  const boxShadow = useGdWellShadow();
  // `padding:12px 16px`, the phone's (`gd-well-web-css.ts`); native keeps the phone layout at every width (O409).
  const well: ViewStyle = {
    borderRadius: GD_RADIUS.well,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: c.well,
    boxShadow,
    minWidth: 0,
  };
  // The heading's 4 below moves to the row when an action shares it (check-in 5.19).
  const heading: ViewStyle = {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 20,
    marginBottom: withAction ? 0 : 4,
    flexShrink: 1,
  };
  const row: ViewStyle = {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 4,
  };
  const title: TextStyle = { ...gdText('smallLabel', 'phone'), color: c.ink2 };
  // Weight 600 as the field's asterisk draws it (`gd-field.native.tsx`); the faces table has no 600 role.
  const req: TextStyle = {
    ...gdText('smallLabel', 'phone'),
    fontWeight: '600',
    color: c.flag,
    marginStart: -3,
  };
  return { well, heading, row, title, req, ink2: c.ink2 };
};
