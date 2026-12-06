'use client';

import { useWindowDimensions, type TextStyle } from 'react-native';
import { isWeb } from '@gymos/platform';
import { GD_EMPTY_NOTE, gdBreakpoint, GLASS_DECK_COLORS, useGlassDeckMode } from '@gymos/ui';
import { gdText } from './gd-text';

/**
 * What the empty note draws from (9.7): padding by width, the colours, and the two text styles. The line
 * is at most 30 characters wide and the title wraps anywhere and balances, on web (React Native has no
 * `ch`, `overflow-wrap` or `text-wrap`; build log, PR A).
 */
export const useGdEmptyNote = () => {
  const c = GLASS_DECK_COLORS[useGlassDeckMode()];
  const breakpoint = gdBreakpoint(useWindowDimensions().width);
  const web = (css: object) => (isWeb ? css : {}) as TextStyle;
  return {
    padding: breakpoint !== 'phone' ? GD_EMPTY_NOTE.padding.desktop : GD_EMPTY_NOTE.padding.phone,
    ink: c.ink,
    // Today sets no title colour (inherits `ink`); Clients sets `ink-sky`. `ink` stands (open point 28).
    title: [
      gdText('emptyNoteTitle', breakpoint),
      { color: c.ink, textAlign: 'center' as const },
      web({ overflowWrap: 'anywhere', textWrap: 'balance' }),
    ],
    line: [
      gdText('emptyNoteLine', breakpoint),
      { color: c.inkSky, textAlign: 'center' as const },
      web({ maxWidth: `${GD_EMPTY_NOTE.lineMaxChars}ch`, textWrap: 'pretty' }),
    ],
  };
};
