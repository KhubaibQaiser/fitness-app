'use client';

import { useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { buildIntakeChart } from './intake-chart';
import type { IntakeModel } from './use-intake-screen';

/** The path chart's drawing for the width its well gives it; null before the working has its figures. */
export const useIntakeChart = ({ values, calc, prefs, today }: IntakeModel) => {
  const [width, setWidth] = useState(0);
  return {
    width,
    onLayout: (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width)),
    view:
      calc === null || today === null
        ? null
        : buildIntakeChart(values.goal, calc, prefs, today, width),
  };
};
