import { YStack } from 'tamagui';
import type { GymosIcon } from '../icons';
import type { IllustrationProps } from './types';

/** The approved mock's sizes: a 96 px disc with a 40 px glyph, or 64 with 27 compact. */
const SIZES = { regular: { disc: 96, glyph: 40 }, compact: { disc: 64, glyph: 27 } } as const;

/**
 * Interim art for an empty-state slot: a kit glyph on a token-tinted disc with a 1px `border.subtle` ring.
 * Decorative, since the title beside it says the same thing, so it is hidden from assistive technology.
 */
export const IllustrationDisc = ({
  icon: Glyph,
  tint,
  ink,
  size = 'regular',
  testID,
}: IllustrationProps & { icon: GymosIcon; tint: string; ink: string }) => {
  const { disc, glyph } = SIZES[size];
  return (
    <YStack
      aria-hidden
      testID={testID}
      width={disc}
      height={disc}
      borderRadius={disc / 2}
      borderWidth={1}
      borderColor="borderSubtle"
      backgroundColor={tint}
      alignItems="center"
      justifyContent="center"
      flexShrink={0}
    >
      <Glyph size={glyph} color={ink} />
    </YStack>
  );
};
