'use client';

import { View } from 'tamagui';
import { GlassDeckSurface } from '@gymos/platform';
import { GdButton } from '../../../glass-deck/gd-button/gd-button';
import type { MealInstructionsModel } from '../use-meal-instructions-screen';

export const MealInstructionsBar = ({ m }: { m: MealInstructionsModel }) => {
  const height = m.desktop ? 56 : 48;
  return (
    <View className="bar">
      <GlassDeckSurface depth="mid" tint="g1" radius={26} className="bar-in">
        <View className="a-qb">
          <GdButton
            kind="cancel"
            todayRow
            label="Cancel"
            disabled={m.saving}
            box={{ height, radius: 18, padX: m.desktop ? 28 : 20, type: { size: 15, line: 24 } }}
            onPress={m.leave.leave}
          />
        </View>
        <View className="a-go" ref={m.primary}>
          <GdButton
            kind="primary"
            bare
            label={m.failure === null ? 'Save' : 'Try again'}
            box={{ height, radius: 18 }}
            form={{ phase: m.phase, waitingLabel: 'Saving…' }}
            onPress={m.onSave}
          />
        </View>
      </GlassDeckSurface>
    </View>
  );
};
