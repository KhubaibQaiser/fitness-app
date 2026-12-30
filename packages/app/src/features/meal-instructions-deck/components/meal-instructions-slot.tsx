'use client';

import type { ReactNode } from 'react';
import { View } from 'tamagui';
import { useMealInstructionsSlot } from '../use-meal-instructions-slot';

export const MealInstructionsSlot = ({
  shows,
  reduced,
  children,
}: {
  shows: string;
  reduced: boolean;
  children: ReactNode;
}) => (
  <View ref={useMealInstructionsSlot(shows, reduced)} className="ban">
    {children}
  </View>
);
