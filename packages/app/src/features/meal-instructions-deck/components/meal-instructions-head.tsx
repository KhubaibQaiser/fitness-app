'use client';

import type { RefObject } from 'react';
import { View } from 'tamagui';
import { GlassDeckSurface } from '@gymos/platform';
import { GdIcon } from '@gymos/ui';
import { GdIconButton } from '../../../glass-deck/gd-icon-button';
import { GdPressable } from '../../../glass-deck/gd-pressable/gd-pressable';

export const MealInstructionsHead = ({
  titleId,
  title,
  onBack,
}: {
  titleId: string;
  title: RefObject<HTMLHeadingElement | null>;
  onBack: () => void;
}) => (
  <View className="head">
    <View className="bk1">
      <GdIconButton name="Back to Account" seat={44} onPress={onBack}>
        <GdIcon name="leftArrow" color="currentColor" />
      </GdIconButton>
    </View>
    <View className="bk2">
      <GdPressable
        role="button"
        aria-label="Back to Account"
        onPress={onBack}
        style={{ borderRadius: 22 }}
      >
        <GlassDeckSurface
          depth="far"
          tint="g1"
          radius={22}
          style={{
            height: 44,
            paddingStart: 10,
            paddingEnd: 16,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <GdIcon name="leftArrow" color="currentColor" />
          <span className="bkn">Account</span>
        </GlassDeckSurface>
      </GdPressable>
    </View>
    <h1 id={titleId} ref={title} tabIndex={-1}>
      Meal naming instructions
    </h1>
  </View>
);
