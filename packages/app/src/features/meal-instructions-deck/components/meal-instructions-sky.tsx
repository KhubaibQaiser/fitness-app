'use client';

import type { ReactNode } from 'react';
import { View } from 'tamagui';
import { GD_GLASS_STYLE_HREF, GlassDeckSky, glassDeckWebCss } from '@gymos/ui';
import { MEAL_INSTRUCTIONS_STYLE_HREF, mealInstructionsWebCss } from '../meal-instructions-web-css';

export const MealInstructionsSky = ({
  reduced = false,
  children,
}: {
  reduced?: boolean;
  children?: ReactNode;
}) => (
  <View className={reduced ? 'gd-meal rm' : 'gd-meal'}>
    <style href={GD_GLASS_STYLE_HREF} precedence="default">
      {glassDeckWebCss()}
    </style>
    <style href={MEAL_INSTRUCTIONS_STYLE_HREF} precedence="default">
      {mealInstructionsWebCss()}
    </style>
    <GlassDeckSky veil />
    {children}
  </View>
);
