'use client';

import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useFadeIn } from '../../use-fade-in';

export type TodayWeekInProps = { reduced: boolean; children: ReactNode };

/** The phone header's week, faded in when the answer brings one (O236). Native: `.native.tsx`. */
export const TodayWeekIn = ({ reduced, children }: TodayWeekInProps) => (
  <View ref={useFadeIn(reduced)}>{children}</View>
);
