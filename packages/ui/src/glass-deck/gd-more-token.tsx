import { Text, View } from 'react-native';
import type { GlassLook } from '../glass/rules';
import { GLASS_DECK_COLORS } from './colors';
import { GD_TOKEN } from './gd-avatar-logic';
import { GdFarPlate } from './gd-far-plate';
import { gdTextProps } from './gd-text-props';
import { GD_RADIUS_ROUND } from './radii';
import { gdTextStyle } from './text-style';
import { useGlassDeckMode } from './use-glass-deck-mode';

/**
 * The phone row's "+N" token (shared design.md 9.4, Today 3.4): a 44 px far-glass disc with "+N" at 13 px
 * in `ink`, named "N more clients. Open Clients". It is not pressable itself; the screen wraps it and opens Clients.
 */
export const GdMoreToken = ({ more, look }: { more: number; look: GlassLook }) => {
  if (!Number.isInteger(more) || more < 1) throw new Error(`GdMoreToken: bad count ${more}`);
  const ink = GLASS_DECK_COLORS[useGlassDeckMode()].ink;
  return (
    <View
      accessible
      accessibilityLabel={`${more} more clients. Open Clients`}
      style={{ width: GD_TOKEN.phone, height: GD_TOKEN.phone }}
    >
      <GdFarPlate
        look={look}
        radius={GD_RADIUS_ROUND}
        style={{
          width: GD_TOKEN.phone,
          height: GD_TOKEN.phone,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text {...gdTextProps(gdTextStyle('tokenMore', 'phone'), ink)}>{`+${more}`}</Text>
      </GdFarPlate>
    </View>
  );
};
