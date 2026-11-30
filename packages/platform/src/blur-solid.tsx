import { YStack, type YStackProps } from 'tamagui';
import { glassPaint, type GlassLook, type GlassTier } from '@gymos/ui';

type Props = YStackProps & { tier: GlassTier; look: GlassLook };

/**
 * Native solid glass: `glass.fallback` with a `border.subtle` hairline, or `border.controlStrong` in
 * high contrast (O55). The palette scrim stays a plain scrim. Never an unblurred tint.
 */
export const GlassSolid = ({ tier, look, ...rest }: Props) => {
  const { fill, edge } = glassPaint(tier, look === 'glass' ? 'solid' : look);
  return (
    <YStack
      backgroundColor={`$${fill}`}
      borderWidth={edge === null ? 0 : 1}
      borderColor={edge === null ? undefined : `$${edge}`}
      {...rest}
    />
  );
};
