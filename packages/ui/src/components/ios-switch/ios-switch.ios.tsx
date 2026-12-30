'use client';

import { Switch } from 'react-native';
import { useTheme } from 'tamagui';
import type { SwitchProps } from './ios-switch-types';

/** iOS draws its own switch (O66): a white thumb, the on track in the brand's border tone in light (O101). */
export const IosSwitch = ({
  checked,
  onCheckedChange,
  disabled = false,
  'aria-label': ariaLabel,
}: SwitchProps) => {
  const theme = useTheme();
  return (
    <Switch
      value={checked}
      onValueChange={onCheckedChange}
      disabled={disabled}
      aria-label={ariaLabel}
      trackColor={{ true: String(theme.actionBorder?.val), false: String(theme.bgSunken?.val) }}
      ios_backgroundColor={String(theme.bgSunken?.val)}
    />
  );
};
