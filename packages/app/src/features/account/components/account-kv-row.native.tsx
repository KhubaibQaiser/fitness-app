import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { GdSkeletonBlock } from '../../../glass-deck/gd-skeleton-block/gd-skeleton-block';
import { useAccountLook } from '../use-account-look.native';

/**
 * Native: a read-only row (Account 5.11, 5.19): the name in `ink-2`, the value weight 500 right-aligned and
 * wrapping. An undefined value breathes as a 96 × 14 bar (state 1). Web: `.kv li` in `account-web-css.ts`.
 */
export const AccountKvRow = ({
  label,
  value,
  first = false,
}: {
  label: string;
  value: ReactNode | undefined;
  first?: boolean;
}) => {
  const s = useAccountLook();
  return (
    <View style={s.kv(first)}>
      <Text style={s.kvKey}>{label}</Text>
      {value === undefined ? (
        <GdSkeletonBlock width={96} height={14} />
      ) : (
        <Text style={s.kvValue}>{value}</Text>
      )}
    </View>
  );
};
