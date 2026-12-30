'use client';

import { Text, View, type TextStyle } from 'react-native';
import { GdIcon } from '@gymos/ui';
import { AUTH } from '../auth-spec';
import { useAuthLook } from '../use-auth-look';

const { info } = AUTH;

/** A long address wraps anywhere (5.5); the style is web only. */
const ANYWHERE: TextStyle & { overflowWrap: 'anywhere' } = { overflowWrap: 'anywhere' };

/**
 * Where the code went (auth design.md 5.5), first in the panel on the code step and the reset step. The reset
 * wording never says whether the account exists.
 */
export const AuthInfoLine = ({ reset, email }: { reset: boolean; email: string }) => {
  const { c, type } = useAuthLook();
  const address = <Text style={[type.lineStrong, { color: c.ink }, ANYWHERE]}>{email}</Text>;
  return (
    <View
      style={{
        flexDirection: 'row',
        gap: info.gap,
        paddingTop: info.padTop,
        paddingHorizontal: info.padX,
        paddingBottom: info.padBottom,
      }}
    >
      <View style={{ marginTop: info.iconTop }}>
        <GdIcon name="mail" use="kind" color={c.ink2} />
      </View>
      <Text style={[type.line, { color: c.ink2, flex: 1, minWidth: 0 }]}>
        {reset ? (
          <>If an account exists for {address}, we sent it a 6-digit code.</>
        ) : (
          <>We sent a 6-digit code to {address}.</>
        )}
      </Text>
    </View>
  );
};
