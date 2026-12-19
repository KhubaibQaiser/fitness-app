import type { TextStyle, ViewStyle } from 'react-native';
import { gdFontFace, useGdColors } from '@gymos/ui';
import { gdText } from '../../glass-deck/gd-text';

/** "Sign out" and "Sign out of all devices": 15/20 weight 500 (Account 5.16). */
const WORDS: TextStyle = {
  fontFamily: gdFontFace('ui', 500).fontFamily,
  fontSize: 15,
  lineHeight: 20,
};
const rule = (color: string, first: boolean): ViewStyle => ({
  borderTopWidth: first ? 0 : 1,
  borderTopColor: color,
});

/**
 * Native: Account's styles in the colours of the app's mode, one per part of the design (Account 3 to 5.19;
 * web: the same rules in `account-web-css.ts`). Phone sizes at every width (O409).
 */
export const useAccountLook = () => {
  const c = useGdColors();
  return {
    c,
    title: [gdText('screenTitle', 'phone'), { color: c.inkSky }],
    // Who (5.4): the 56 px disc, the name 24/28 display and the email 14/20.
    who: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingTop: 8,
      paddingHorizontal: 12,
      paddingBottom: 12,
    },
    disc: {
      width: 56,
      height: 56,
      borderRadius: 28,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: c.field,
      borderWidth: 1,
      borderColor: c.edge,
    },
    initials: {
      fontFamily: gdFontFace('display', 650).fontFamily,
      fontSize: 20,
      lineHeight: 20,
      letterSpacing: 0.4,
      color: c.ink,
    },
    name: [gdText('screenTitle', 'phone'), { color: c.ink }],
    email: [gdText('caption', 'phone'), { color: c.ink2 }],
    // Rows (5.11, 5.12): a rule line above every row but the first under a heading.
    kv: (first: boolean): ViewStyle => ({
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 16,
      minHeight: 36,
      paddingVertical: 8,
      ...rule(c.rule, first),
    }),
    kvKey: [gdText('caption', 'phone'), { color: c.ink2, flexShrink: 0 }],
    kvValue: [
      gdText('listRowFigure', 'phone'),
      { color: c.ink, flexShrink: 1, minWidth: 0, textAlign: 'right' },
    ],
    // Under 375 a setting row stacks, its choice at full width (3.5).
    row: (first: boolean, stacked: boolean): ViewStyle => ({
      flexDirection: stacked ? 'column' : 'row',
      alignItems: stacked ? 'stretch' : 'center',
      justifyContent: 'space-between',
      gap: stacked ? 8 : 12,
      minHeight: 56,
      paddingTop: stacked ? 10 : 8,
      paddingBottom: stacked ? 12 : 8,
      ...rule(c.rule, first),
    }),
    rowName: [gdText('listRowName', 'phone'), { color: c.ink }],
    small: [gdText('fieldHelper', 'phone'), { color: c.ink2 }],
    status: { ...gdText('smallLabel', 'phone'), color: c.ink2 },
    error: [gdText('fieldError', 'phone'), { color: c.flag, flex: 1 }],
    // The link row (shared 9.32): 8 px past the well's text each side, min-height 52, radius 12.
    link: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      minHeight: 52,
      paddingVertical: 6,
      paddingHorizontal: 8,
      borderRadius: 12,
    },
    // "Sign out" (5.16): the page quiet button, 46 tall, radius 14, at .8 while it works.
    quiet: (busy: boolean): ViewStyle => ({
      height: 46,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: c.field,
      borderWidth: 1,
      borderColor: c.rule,
      opacity: busy ? 0.8 : 1,
    }),
    quietWords: { ...WORDS, color: c.ink },
    apart: { marginTop: 12, paddingTop: 4, ...rule(c.rule, false) },
    danger: { ...WORDS, color: c.flag },
    dangerSmall: [
      gdText('fieldHelper', 'phone'),
      { color: c.ink2, textAlign: 'center', paddingBottom: 2 },
    ],
    // About (5.19): the privacy sentence under a rule line, then the guidance sentence.
    privacyBox: { paddingTop: 8, paddingBottom: 4, ...rule(c.rule, false) },
    privacy: [gdText('caption', 'phone'), { color: c.ink }],
  } as const;
};
