'use client';

import { View } from 'tamagui';
import { IntakeIcon } from '../../intake-deck/components/intake-icon';

export const GoalFieldError = ({ id, error }: { id: string; error: string }) => (
  <View id={id} className="err msg-in">
    <span className="ic">
      <IntakeIcon name="warn" size={16} stroke={2.2} />
    </span>
    <span>{error}</span>
  </View>
);
