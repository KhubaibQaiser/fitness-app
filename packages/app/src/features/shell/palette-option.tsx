'use client';

import { View as RnView, Text } from 'react-native';
import { View } from 'tamagui';
import { GdIcon, gdTextProps, gdTextStyle } from '@gymos/ui';
import { PaletteAvatar } from './command-palette/palette-avatar';
import { PALETTE_LOOK } from './command-palette/palette-look';
import { usePaletteLook } from './command-palette/use-palette-look';
import type { PaletteOption as Option } from './palette-options';

const { height, padStart, padEnd, gap, radius, mark } = PALETTE_LOOK.row;

export const PaletteOption = ({
  domId,
  option,
  selected,
  onChoose,
  onPoint,
}: {
  domId: string;
  option: Option;
  selected: boolean;
  onChoose: (option: Option) => void;
  onPoint: (option: Option) => void;
}) => {
  const { c } = usePaletteLook();
  return (
    <View
      id={domId}
      role="option"
      aria-selected={selected}
      flexDirection="row"
      alignItems="center"
      cursor="pointer"
      style={{ height, gap, paddingStart: padStart, paddingEnd: padEnd, borderRadius: radius }}
      onPress={() => onChoose(option)}
      onPointerMove={() => onPoint(option)}
    >
      {option.client && option.kind === 'client' ? (
        <PaletteAvatar name={option.client.name} />
      ) : (
        <RnView
          style={{ width: mark, height: mark, alignItems: 'center', justifyContent: 'center' }}
        >
          <GdIcon name="rightArrow" use="searchAction" color={c.ink2} />
        </RnView>
      )}
      <Text
        numberOfLines={1}
        {...gdTextProps(gdTextStyle('toastText', 'desktop', selected), c.ink)}
      >
        {option.label}
      </Text>
    </View>
  );
};
