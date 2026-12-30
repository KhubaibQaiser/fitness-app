'use client';

import { YStack } from 'tamagui';
import { Check } from '../icons';
import { ChipFace } from './chip-face';
import { ChipLabel } from './chip-label';
import { pressKeys } from './key-press';
import { useStateLayer } from './use-state-layer';

/**
 * A checkbox chip: a checkbox with a leading box icon, filled like a pressed filter chip when checked, so
 * colour is never the only signal (critique, dietary; O66).
 */
export const CheckboxChip = ({
  label,
  checked,
  onCheckedChange,
}: {
  label: string;
  checked: boolean;
  onCheckedChange: (next: boolean) => void;
}) => {
  const layer = useStateLayer();
  const toggle = () => onCheckedChange(!checked);
  return (
    <ChipFace
      role="checkbox"
      aria-checked={checked}
      tabIndex={0}
      on={checked}
      onPress={toggle}
      {...pressKeys(toggle)}
      {...(checked
        ? {}
        : { backgroundColor: `transparent hover:${layer.hover} press:${layer.press}` })}
    >
      <YStack
        aria-hidden
        width={16}
        height={16}
        borderRadius={4}
        borderWidth={2}
        borderColor={checked ? 'actionFg' : 'fgSecondary'}
        alignItems="center"
        justifyContent="center"
      >
        {checked ? <Check size={12} color="actionFg" /> : null}
      </YStack>
      <ChipLabel on={checked}>{label}</ChipLabel>
    </ChipFace>
  );
};
