'use client';

import { View } from 'react-native';
import { GlassDeckSurface } from '@gymos/platform';
import { GdPressable } from '../../glass-deck/gd-pressable';
import { AuthThemeIcon } from './auth-theme-icon';
import { useAuthThemeToggle } from './use-auth-theme-toggle';

/**
 * The light and dark toggle (auth design.md 5.6, O243): one round 44 px button of far glass at the window's
 * top right, a sun in the light theme and a moon in the dark. It stands outside the brand and the scrolling
 * layer, so it stays put while they move, and it is first in the tab order.
 */
export const AuthThemeToggle = () => {
  const t = useAuthThemeToggle();
  const round = t.size / 2;
  return (
    <View style={{ position: 'absolute', zIndex: 1, ...t.place }}>
      <GdPressable
        role="button"
        aria-label={t.name}
        onPress={t.press}
        style={{ width: t.size, height: t.size, borderRadius: round }}
        contentStyle={{ borderRadius: round }}
      >
        <GlassDeckSurface
          depth="far"
          radius={round}
          style={{ width: t.size, height: t.size, alignItems: 'center', justifyContent: 'center' }}
        >
          <AuthThemeIcon name="sun" active={t.icon === 'sun'} color={t.color} />
          <AuthThemeIcon name="moon" active={t.icon === 'moon'} color={t.color} />
        </GlassDeckSurface>
      </GdPressable>
    </View>
  );
};
