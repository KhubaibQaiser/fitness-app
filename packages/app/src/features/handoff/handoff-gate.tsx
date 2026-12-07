'use client';

import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import { useHandoffGate } from './use-handoff-gate';

/** No box of its own: Today lays out as if the gate were not there. Web only, so outside React Native's types. */
const NO_BOX = { display: 'contents' } as unknown as ViewStyle;

/**
 * Around Today's route. While sign-in's check draws, Today's route is already mounted under the auth layer
 * but draws nothing, so its entrance starts with the hand-off and not before it (auth design.md 7.9). While
 * the panel arrives Today takes no input and is hidden from assistive technology; at the landing it has focus.
 */
export const HandoffGate = ({ children }: { children: ReactNode }) => {
  const gate = useHandoffGate();
  return (
    <View ref={gate.wrap} style={NO_BOX}>
      {gate.draws ? children : null}
    </View>
  );
};
