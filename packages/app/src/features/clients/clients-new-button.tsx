'use client';

import { Text } from 'react-native';
import {
  GdFarPlate,
  GdIcon,
  GLASS_DECK_COLORS,
  type GlassDeckMode,
  type GlassLook,
} from '@gymos/ui';
import { GdPressable } from '../../glass-deck/gd-pressable';
import { CLIENTS_WORDS } from './clients-copy';
import { clientsText } from './clients-type';

/**
 * "New client" (design.md 5.1): far glass with no drop shadow, 40 tall with 2 px of touch above and below, the
 * `plus` at 18 px. It goes to the intake (`/clients/new`).
 */
export const ClientsNewButton = ({
  look,
  theme,
  onPress,
}: {
  look: GlassLook;
  theme: GlassDeckMode;
  onPress: () => void;
}) => {
  const ink = GLASS_DECK_COLORS[theme].ink;
  return (
    <GdPressable role="link" onPress={onPress} hitSlopY={2} contentStyle={{ borderRadius: 14 }}>
      <GdFarPlate
        look={look}
        radius={14}
        style={{
          height: 40,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          paddingStart: 10,
          paddingEnd: 14,
        }}
      >
        <GdIcon name="plus" use="headerPlus" color={ink} />
        <Text style={[clientsText(14, 500), { color: ink }]}>{CLIENTS_WORDS.newClient}</Text>
      </GdFarPlate>
    </GdPressable>
  );
};
