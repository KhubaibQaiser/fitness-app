'use client';

import type { ReactNode } from 'react';
import { View } from 'tamagui';
import { GdIcon } from '@gymos/ui';

export const MealInstructionsMessage = ({
  kind,
  role,
  title,
  children,
}: {
  kind: 'banner' | 'alert' | 'note';
  role?: 'alert' | 'status';
  title?: string;
  children: ReactNode;
}) => (
  <View className={`msg ${kind}`} {...(role === undefined ? {} : { role })}>
    <span className="ic">
      <GdIcon name={kind === 'note' ? 'clock' : 'warn'} use="kind" color="currentColor" />
    </span>
    <span>
      {title === undefined ? null : <b>{title}</b>}
      {children}
    </span>
  </View>
);
