'use client';

import { View } from 'tamagui';
import { HELPER } from '../meal-instructions-copy';

export const MealInstructionsLoading = () => (
  <View className="gd-well">
    <View className="sk lb" />
    <View className="sk bx" />
    <p className="fe" />
    <p className="hlp">{HELPER}</p>
  </View>
);
