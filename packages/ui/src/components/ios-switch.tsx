'use client';

import { YStack } from 'tamagui';
import { Check } from '../icons';
import { pressKeys } from './key-press';
import { ROW_CONTROL_BORDER } from './row-styles';

export type SwitchProps = {
  checked: boolean;
  onCheckedChange: (next: boolean) => void;
  disabled?: boolean;
  'aria-label'?: string;
};

/**
 * The kit switch, Material's form (O66): a 52×32 track; off has a control-border edge to reach 3:1 and a
 * 16 px thumb, on fills the track and grows the ink thumb to 24 px. F1c's light-mode rule (O101): the on track
 * takes the brand's border tone. On, the thumb carries the sheet's check in `actionText` (the owner, Q15; the fill
 * rule keeps the brand fill off icons): 3.46:1 on the ink thumb in light, 11.20:1 in dark. Web and Android draw
 * this; iOS draws the system switch (`ios-switch.ios.tsx`).
 */
export const IosSwitch = ({
  checked,
  onCheckedChange,
  disabled = false,
  'aria-label': ariaLabel,
}: SwitchProps) => {
  const toggle = () => {
    if (!disabled) onCheckedChange(!checked);
  };
  return (
    <YStack
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      tabIndex={0}
      minWidth={52}
      minHeight={48}
      alignItems="center"
      justifyContent="center"
      cursor={disabled ? 'default' : 'pointer'}
      opacity={disabled ? 0.4 : 1}
      outlineWidth="focus-visible:2px"
      outlineColor="focus-visible:focusRing"
      outlineStyle="focus-visible:solid"
      outlineOffset="focus-visible:2px"
      onPress={toggle}
      {...pressKeys(toggle)}
    >
      <YStack
        width={52}
        height={32}
        borderRadius={16}
        borderWidth={2}
        borderColor={checked ? 'actionBorder' : ROW_CONTROL_BORDER}
        backgroundColor={checked ? 'actionBorder' : 'elevatedBg'}
        flexDirection="row"
        alignItems="center"
        justifyContent={checked ? 'flex-end' : 'flex-start'}
        paddingHorizontal={checked ? 2 : 6}
      >
        <YStack
          width={checked ? 24 : 16}
          height={checked ? 24 : 16}
          borderRadius={12}
          alignItems="center"
          justifyContent="center"
          backgroundColor={checked ? 'actionFg' : 'fgSecondary'}
        >
          {checked ? <Check size={16} color="actionText" /> : null}
        </YStack>
      </YStack>
    </YStack>
  );
};
