import { Text, View } from 'react-native';
import { GdIcon } from '@gymos/ui';
import { GdSkeletonBlock } from '../../../../glass-deck/gd-skeleton-block/gd-skeleton-block';
import { useAccountLook } from '../../use-account-look.native';
import type { AccountModel } from '../../use-account-screen';

/**
 * Native: who is signed in (Account 5.4, 5.5): the disc with the initials, the name and the email, both wrapping.
 * No photo button yet (as web). While loading the initials are hidden and the name and email breathe as 168 × 20
 * and 132 × 12 bars (state 1). Web: `account-who.tsx`.
 */
export const AccountWho = ({ m }: { m: AccountModel }) => {
  const s = useAccountLook();
  return (
    <View style={s.who}>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={s.disc}
      >
        {m.who?.initials === null ? (
          <GdIcon name="user" color={s.initials.color} />
        ) : (
          <Text style={s.initials}>{m.who?.initials ?? ''}</Text>
        )}
      </View>
      <View style={{ flexShrink: 1, minWidth: 0, gap: m.who === undefined ? 8 : 0 }}>
        {m.who === undefined ? (
          <>
            <GdSkeletonBlock width={168} height={20} />
            <GdSkeletonBlock width={132} height={12} />
          </>
        ) : (
          <>
            <Text accessibilityRole="header" style={s.name}>
              {m.who.name}
            </Text>
            <Text style={s.email}>{m.who.email}</Text>
          </>
        )}
      </View>
    </View>
  );
};
