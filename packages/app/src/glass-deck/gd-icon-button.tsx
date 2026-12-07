'use client';

import type { ReactNode } from 'react';
import { GlassDeckSurface } from '@gymos/platform';
import { GD_ICON_BUTTON } from '@gymos/ui';
import { GdPressable } from './gd-pressable';

/**
 * A round icon button: a far-glass disc `seat` wide in a 44 px touch target, the Glass Deck press and the
 * default focus ring, and whatever it is given inside (an icon, or an icon swap). `name` is its accessible
 * name: an icon-only control must carry one. Position it from outside.
 */
export const GdIconButton = ({
  name,
  onPress,
  seat,
  children,
}: {
  name: string;
  onPress: () => void;
  /** The disc's diameter: 44 for the auth theme toggle; shared 9.21's header button has a 28 px seat. */
  seat: number;
  children: ReactNode;
}) => {
  const target = GD_ICON_BUTTON.target;
  return (
    <GdPressable
      role="button"
      aria-label={name}
      onPress={onPress}
      style={{ width: target, height: target, borderRadius: target / 2 }}
      contentStyle={{
        borderRadius: target / 2,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <GlassDeckSurface
        depth="far"
        radius={seat / 2}
        style={{ width: seat, height: seat, alignItems: 'center', justifyContent: 'center' }}
      >
        {children}
      </GlassDeckSurface>
    </GdPressable>
  );
};
