'use client';

import type { ReactNode } from 'react';
import { View } from 'tamagui';
import { usePlanDeckOptionTabs } from '../../../use-plan-deck-option-tabs';

export const PlanDeckOptionTabs = ({
  chosen,
  children,
}: {
  chosen: string;
  children: ReactNode;
}) => {
  const { box, edges } = usePlanDeckOptionTabs(chosen);
  return (
    <View ref={box} className={edges}>
      {children}
    </View>
  );
};
