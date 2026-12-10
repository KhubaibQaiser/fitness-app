'use client';

import { Text } from 'react-native';
import { GdIcon, GLASS_DECK_COLORS, type GlassDeckMode } from '@gymos/ui';
import { GdPressable } from '../../glass-deck/gd-pressable';
import { CLIENTS_WORDS } from './clients-copy';
import { clientsText } from './clients-type';

/**
 * "New client", the screen's primary (ruled 2026-12-10: solid lens, no accent): the shared primary's `lens`
 * fill and `on-lens` ink (shared 9.2) in the header button's own box (5.1): 40 tall with a 44 px touch area,
 * the `plus` at 18 px. No shadow: the phone column's edge would cut the primary's. It goes to the intake
 * (`/clients/new`).
 */
export const ClientsNewButton = ({
  theme,
  phone,
  onPress,
}: {
  theme: GlassDeckMode;
  phone: boolean;
  onPress: () => void;
}) => {
  const { lens, onLens } = GLASS_DECK_COLORS[theme];
  return (
    <GdPressable
      role="link"
      onPress={onPress}
      // The phone's column starts at the button's top edge and cuts the touch above it, so 4 below makes the 44.
      hitSlopY={phone ? 4 : 2}
      contentStyle={{
        height: 40,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingStart: 10,
        paddingEnd: 14,
        borderRadius: 14,
        backgroundColor: lens,
      }}
    >
      <GdIcon name="plus" use="headerPlus" color={onLens} />
      <Text style={[clientsText(14, 500), { color: onLens }]}>{CLIENTS_WORDS.newClient}</Text>
    </GdPressable>
  );
};
