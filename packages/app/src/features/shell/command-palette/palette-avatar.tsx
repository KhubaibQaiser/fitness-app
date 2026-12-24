'use client';

import { Text, View } from 'react-native';
import { GdIcon, gdInitials, gdTextProps, gdTextStyle, useGdColors } from '@gymos/ui';
import { PALETTE_LOOK } from './palette-look';

const { mark } = PALETTE_LOOK.row;

export const PaletteAvatar = ({ name }: { name: string }) => {
  const c = useGdColors();
  const initials = gdInitials(name);
  return (
    <View
      aria-hidden
      style={{
        width: mark,
        height: mark,
        borderRadius: mark / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: c.g1,
        boxShadow: `inset 0 0 0 1px ${c.edge}`,
      }}
    >
      {initials === null ? (
        <GdIcon name="user" use="kind" color={c.ink} />
      ) : (
        <Text {...gdTextProps(gdTextStyle('smallInitials', 'desktop'), c.ink)}>{initials}</Text>
      )}
    </View>
  );
};
