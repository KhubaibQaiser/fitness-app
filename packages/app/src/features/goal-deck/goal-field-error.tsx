'use client';

import { View } from 'tamagui';
import { GdIcon } from '@gymos/ui';

export const GoalFieldError = ({ id, error }: { id: string; error: string }) => (
  <View id={id} className="err msg-in">
    <span className="ic">
      <GdIcon name="warn" use="kind" color="currentColor" />
    </span>
    <span>{error}</span>
  </View>
);
