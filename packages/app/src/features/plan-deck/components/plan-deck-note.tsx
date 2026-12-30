'use client';

import type { ReactNode } from 'react';
import { Text, View } from 'tamagui';
import { GlassDeckSurface } from '@gymos/platform';
import { GD_EMPTY_NOTE, GD_RADIUS_ROUND, GdIcon, type GdIconName } from '@gymos/ui';
import { GdButton } from '../../../glass-deck/gd-button/gd-button';

/**
 * An in-flow note (design 6, shared 9.27's `.mt`): the far-glass disc, the title as the page's one heading (22/28),
 * the line, what the state adds (a field, a reason), the `btn2` and an optional text button under it.
 */
export const PlanDeckNote = ({
  icon,
  title,
  line,
  action,
  link,
  children,
}: {
  icon: GdIconName;
  title: string;
  line: string;
  action?: { label: string; onPress: () => void } | undefined;
  link?: { label: string; onPress: () => void } | undefined;
  children?: ReactNode;
}) => (
  <View className="mt full">
    <GlassDeckSurface
      depth="far"
      radius={GD_RADIUS_ROUND}
      className="e-ic"
      style={{
        width: GD_EMPTY_NOTE.discSize,
        height: GD_EMPTY_NOTE.discSize,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <GdIcon name={icon} use="noteDisc" color="currentColor" />
    </GlassDeckSurface>
    <Text render="h1" tabIndex={-1}>
      {title}
    </Text>
    <Text render="p">{line}</Text>
    {children}
    {action === undefined ? null : (
      <View className="go">
        <GdButton kind="btn2" label={action.label} onPress={action.onPress} />
      </View>
    )}
    {link === undefined ? null : (
      <button type="button" className="lnk" onClick={link.onPress}>
        {link.label}
      </button>
    )}
  </View>
);
