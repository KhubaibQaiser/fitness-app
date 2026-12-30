'use client';

import { useWindowDimensions, type TextStyle } from 'react-native';
import { isWeb } from '@gymos/platform';
import { GD_EMPTY_NOTE, gdBreakpoint, useGdColors } from '@gymos/ui';
import { gdText } from '../gd-text';

/**
 * What the empty note draws from (9.7): padding by width, the colours, and the two text styles. The line
 * is at most 30 characters wide and the title wraps anywhere and balances, on web (React Native has no
 * `ch`, `overflow-wrap` or `text-wrap`; build log, PR A). In a pane's flow the line is `ink-2`, 32 wide (9.27),
 * unless `skyLine` keeps the window note's `ink-sky` line (Account's state 3, which web draws with the window note).
 */
export const useGdEmptyNote = (inFlow = false, skyLine = false) => {
  const c = useGdColors();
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
      { color: inFlow && !skyLine ? c.ink2 : c.inkSky, textAlign: 'center' as const },
      web({
        maxWidth: `${inFlow ? GD_EMPTY_NOTE.inFlow.lineMaxChars : GD_EMPTY_NOTE.lineMaxChars}ch`,
        textWrap: 'pretty',
      }),
    ],
  };
};
