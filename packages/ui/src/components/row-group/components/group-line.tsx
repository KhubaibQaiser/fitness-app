import { styled, YStack } from 'tamagui';

/**
 * The 1 px `border.subtle` hairline across the top of every row but the first. It is absolute, so it takes
 * no layout: every row has the same height and content offset, first or not, and the line fades as plain
 * opacity. It comes after the row, so it draws over a row's hover fill.
 */
export const GroupLine = styled(YStack, {
  name: 'RowGroupLine',
  position: 'absolute',
  top: 0,
  start: 0,
  end: 0,
  height: 1,
  backgroundColor: 'borderSubtle',
  pointerEvents: 'none',
});
