import { XStack } from 'tamagui';
import type { GymosIcon } from '../icons';
import { isRtl } from './bidi';

/**
 * A glyph from the project set (U4), hidden from assistive technology: an icon-only control carries the name.
 * `mirrorInRtl` flips direction-bearing glyphs (chevrons, back arrows) in right to left.
 */
export const Icon = ({
  icon: Glyph,
  size = 20,
  color = 'fgSecondary',
  mirrorInRtl = false,
}: {
  icon: GymosIcon;
  size?: number;
  color?: string;
  mirrorInRtl?: boolean;
}) => (
  <XStack aria-hidden scaleX={mirrorInRtl && isRtl() ? -1 : 1}>
    <Glyph size={size} color={color} />
  </XStack>
);
