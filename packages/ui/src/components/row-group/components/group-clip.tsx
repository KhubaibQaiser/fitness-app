import { styled, YStack } from 'tamagui';

/** The clip, inside the 1 px border: radius 13 (14 less the border), so its corners meet the card's. */
export const GroupClip = styled(YStack, {
  name: 'RowGroupClip',
  borderRadius: 13,
  overflow: 'hidden',
});
