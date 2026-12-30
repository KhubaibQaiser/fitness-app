'use client';

import { View } from 'tamagui';
import { GdIcon } from '../gd-icon/gd-icon';
import { useGdColors } from '../use-gd-colors';
import { gdStatusDiscBox, type GdStatusDiscProps } from './gd-status-disc-props';
import { useGdStatusDisc } from './use-gd-status-disc';

export const GdStatusDisc = ({ mark, size, use, margins }: GdStatusDiscProps) => {
  const c = useGdColors();
  const ref = useGdStatusDisc();
  return (
    <View
      ref={ref}
      style={{ ...gdStatusDiscBox(size), ...margins, backgroundColor: c[mark.status] }}
    >
      <GdIcon name={mark.icon} use={use} color={c.base} />
    </View>
  );
};
