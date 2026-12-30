import { Text } from 'react-native';
import { Tooltip } from 'tamagui';
import { useGdColors } from '../use-gd-colors';
import { GD_TOOLTIP, type GdTooltipProps } from './gd-tooltip-props';

/**
 * Web: a Glass Deck tooltip on Tamagui's Tooltip, so Tamagui's popper places it (opens to `side`, flips and
 * shifts to stay in view). It opens on hover after a short rest and on keyboard focus (focus-visible only),
 * and closes on blur, leave, Escape and scroll. It has no motion, so reduced motion needs nothing. Native has
 * no hover: `.native.tsx` passes the control through.
 */
export const GdTooltip = ({ label, side = 'right', children }: GdTooltipProps) => {
  const c = useGdColors();
  return (
    <Tooltip
      placement={side}
      offset={GD_TOOLTIP.offset}
      delay={GD_TOOLTIP.delayMs}
      focus={{ enabled: true, visibleOnly: true }}
      zIndex={GD_TOOLTIP.zIndex}
    >
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Content
        backgroundColor={c.lens}
        borderRadius={GD_TOOLTIP.radius}
        paddingHorizontal={GD_TOOLTIP.padX}
        paddingVertical={GD_TOOLTIP.padY}
        shadowColor={c.liftSh}
        shadowRadius={24}
        shadowOffset={{ width: 0, height: 8 }}
      >
        <Text
          numberOfLines={1}
          style={{
            color: c.onLens,
            fontSize: GD_TOOLTIP.fontSize,
            lineHeight: GD_TOOLTIP.lineHeight,
            fontWeight: GD_TOOLTIP.fontWeight,
          }}
        >
          {label}
        </Text>
      </Tooltip.Content>
    </Tooltip>
  );
};
