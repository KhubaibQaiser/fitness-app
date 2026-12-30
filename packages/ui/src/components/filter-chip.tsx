'use client';

import { Platform } from 'react-native';
import { XStack } from 'tamagui';
import { Check } from '../icons';
import { ChipFace } from './chip-face';
import { ChipLabel } from './chip-label';
import { pressKeys } from './key-press';
import { Ltr } from './ltr';
import { useStateLayer } from './use-state-layer';

/**
 * A filter chip: a button with `aria-pressed`. The count sits in the label ("Overdue · 12"), isolated left to
 * right. Pressed adds the brand fill, a check and a 600 label, against 500 unpressed (O52, O66).
 */
export const FilterChip = ({
  label,
  count,
  pressed,
  onPress,
}: {
  label: string;
  count?: number;
  pressed: boolean;
  onPress: () => void;
}) => {
  const layer = useStateLayer();
  return (
    <ChipFace
      role="button"
      // Native has no pressed state; a selected button is how VoiceOver and TalkBack read a toggle.
      {...(Platform.OS === 'web' ? { 'aria-pressed': pressed } : { 'aria-selected': pressed })}
      tabIndex={0}
      on={pressed}
      onPress={onPress}
      {...pressKeys(onPress)}
      {...(pressed
        ? {}
        : { backgroundColor: `transparent hover:${layer.hover} press:${layer.press}` })}
    >
      {pressed ? (
        <XStack aria-hidden>
          <Check size={16} color="actionFg" />
        </XStack>
      ) : null}
      {/* Tabular figures for the count, Today's `.n`: only digits change width, and the label has no others. */}
      <ChipLabel on={pressed} fontVariant={['tabular-nums']}>
        {label}
        {count === undefined ? null : (
          <>
            {' · '}
            <Ltr>{String(count)}</Ltr>
          </>
        )}
      </ChipLabel>
    </ChipFace>
  );
};
