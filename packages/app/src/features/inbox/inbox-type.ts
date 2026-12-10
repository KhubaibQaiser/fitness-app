import type { TextStyle } from 'react-native';
import { gdFontFace } from '@gymos/ui';

/** The Inbox's own text sizes, as the prototype's CSS writes them (design.md 5.3 to 5.9), on `f-ui`. */
export const inboxText = (size: number, weight: 400 | 500 | 650, lineHeight = 20): TextStyle =>
  ({ ...gdFontFace('ui', weight), fontSize: size, lineHeight }) as unknown as TextStyle;
