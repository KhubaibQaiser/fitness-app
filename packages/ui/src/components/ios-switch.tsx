'use client';

import { YStack } from 'tamagui';

export type SwitchProps = {
  checked: boolean;
  onCheckedChange: (next: boolean) => void;
  disabled?: boolean;
  'aria-label'?: string;
};

/**
 * The kit switch, Material's form (O66): a 52×32 track; off has a control-border edge to reach 3:1 and a
 * 16 px thumb, on fills the track and grows the ink thumb to 24 px. F1c's light-mode rule (O101): the on track
 * takes the brand's border tone. Web and Android draw this; iOS draws the system switch (`ios-switch.ios.tsx`).
 */
export const IosSwitch = ({
  checked,
  onCheckedChange,
  disabled = false,
  'aria-label': ariaLabel,
}: SwitchProps) => (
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
    onPress={() => {
      if (!disabled) onCheckedChange(!checked);
    }}
  >
    <YStack
      width={52}
      height={32}
      borderRadius={16}
      borderWidth={2}
      borderColor={checked ? 'actionBorder' : 'borderControl'}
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
        backgroundColor={checked ? 'actionFg' : 'fgSecondary'}
      />
    </YStack>
  </YStack>
);
