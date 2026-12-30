'use client';

import { View } from 'react-native';
import { GdIconButton } from '../../../glass-deck/gd-icon-button';
import { GdIconSwap } from '../../../glass-deck/gd-icon-swap/gd-icon-swap';
import { useAuthThemeToggle } from '../use-auth-theme-toggle';

/**
 * The light and dark toggle (auth design.md 5.6, O252): the shared round icon button
 * at the window's top right with a sun and moon swap in it. It stands outside the brand and the scrolling
 * layer, so it stays put while they move, and it is first in the tab order.
 */
export const AuthThemeToggle = () => {
  const t = useAuthThemeToggle();
  return (
    <View style={{ position: 'absolute', zIndex: 1, ...t.place }}>
      <GdIconButton name={t.name} onPress={t.press} seat={t.seat}>
        <GdIconSwap icons={['sun', 'moon']} value={t.icon} color={t.color} />
      </GdIconButton>
    </View>
  );
};
