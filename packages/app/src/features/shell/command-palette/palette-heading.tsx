'use client';

import { Text, View } from 'react-native';
import { gdTextProps, gdTextStyle, useGdColors } from '@gymos/ui';
import { PALETTE_LOOK } from './palette-look';

const { padTop, padX, padBottom } = PALETTE_LOOK.heading;

export const PaletteHeading = ({ label }: { label: string }) => (
  <View style={{ paddingTop: padTop, paddingHorizontal: padX, paddingBottom: padBottom }}>
    <Text {...gdTextProps(gdTextStyle('smallLabel', 'desktop'), useGdColors().ink2)}>{label}</Text>
  </View>
);
