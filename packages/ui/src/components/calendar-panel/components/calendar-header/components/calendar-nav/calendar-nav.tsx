'use client';

import type { ReactNode } from 'react';
import { YStack } from 'tamagui';
import { pressable } from '../../../../../field-css';
import { RtlMirror } from './components/rtl-mirror';

/** Previous or next: a 44 pt button that stays pressable at the range edge (it then does nothing) and says so. */
export const CalendarNav = ({
  label,
  enabled,
  onPress,
  children,
}: {
  label: string;
  enabled: boolean;
  onPress: () => void;
  children: ReactNode;
}) => (
  <YStack
    {...pressable}
    role="button"
    aria-label={label}
    aria-disabled={!enabled}
    width={44}
    height={44}
    borderRadius={10}
    alignItems="center"
    justifyContent="center"
    cursor={enabled ? 'pointer' : 'default'}
    opacity={enabled ? 1 : 0.4}
    onPress={() => {
      if (enabled) onPress();
    }}
  >
    <RtlMirror>{children}</RtlMirror>
  </YStack>
);
