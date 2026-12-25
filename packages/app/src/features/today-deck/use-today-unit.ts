'use client';

import { useContext } from 'react';
import type { WeightUnit } from '@gymos/core/units';
import { useMe, usePublicConfig } from '../../api';
import { unitPrefsFrom } from '../../lib/unit-prefs';
import { TodayFixtureContext } from './today-fixture-context';

export const useTodayUnit = (): WeightUnit => {
  const live = useContext(TodayFixtureContext) === null;
  const me = useMe(live);
  const config = usePublicConfig(live);
  return live ? unitPrefsFrom(me.data, config.data).weight : 'kg';
};
