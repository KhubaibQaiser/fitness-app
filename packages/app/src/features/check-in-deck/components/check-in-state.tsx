'use client';

import { Text } from 'tamagui';
import { GdIcon, type GdIconName } from '@gymos/ui';

/** A state in words (shared 9.22's `kind`): a 16 px icon, stroke 2.2, gap 6, 650, in the state's colour. */
export const CheckInState = ({
  icon,
  words,
  color,
  pop = false,
}: {
  icon: GdIconName | null;
  words: string;
  color: string;
  /** The icon pops once as the verdict arrives (design 7.4 step 5). */
  pop?: boolean;
}) => (
  <Text className="kind" style={{ ['--c' as string]: color }}>
    {icon === null ? null : (
      <Text className={pop ? 'ic pop' : 'ic'}>
        <GdIcon name={icon} use="kind" color="currentColor" />
      </Text>
    )}
    {words}
  </Text>
);
