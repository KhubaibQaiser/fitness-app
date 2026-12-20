import type { TextStyle, ViewStyle } from 'react-native';
import { useGdColors, useReducedMotion } from '@gymos/ui';
import { gdText } from '../gd-text';

/** Native: the accordion's styles in the app's mode and whether motion is reduced (shared 9.40; `gd-accordion-web-css.ts` is web's). */
export const useGdAccordionLook = () => {
  const c = useGdColors();
  const reduced = useReducedMotion();
  // 8 past the words on each side (`margin: 0 -8px`), so the press and the words line up with the well's edge.
  const header: ViewStyle = { marginHorizontal: -8 };
  const headerContent: ViewStyle = {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 12,
  };
  const rule: ViewStyle = { borderTopWidth: 1, borderTopColor: c.rule };
  const title: TextStyle = { ...gdText('listRowName', 'phone'), color: c.ink };
  const small: TextStyle = { ...gdText('fieldHelper', 'phone'), color: c.ink2 };
  const words: ViewStyle = { flex: 1, minWidth: 0 };
  // The body measures itself at full height inside a box whose height folds.
  const fold: ViewStyle = { overflow: 'hidden' };
  const inner: ViewStyle = { position: 'absolute', top: 0, start: 0, end: 0 };
  const paragraph: TextStyle = {
    ...gdText('caption', 'phone'),
    color: c.ink,
    paddingTop: 2,
    paddingBottom: 14,
  };
  return {
    reduced,
    header,
    headerContent,
    rule,
    title,
    small,
    words,
    fold,
    inner,
    paragraph,
    ink2: c.ink2,
  };
};
