'use client';

import { Text, View } from 'react-native';
import { GdIcon, GlassDeckRecipe } from '@gymos/ui';
import { authRise } from '../auth-motion';
import type { AuthNotice as Notice } from '../auth-outcomes';
import { AUTH } from '../auth-spec';
import { useAuthArrive } from '../use-auth-arrive';
import { useAuthLook } from '../use-auth-look';

const { notice: spec } = AUTH;

/**
 * A failure that belongs to no field (auth design.md 5.4): a quiet well with an amber icon and a sentence,
 * and the request reference on a line of its own. It rises 8 px and fades in on the layout spring as the
 * panel grows. The screen's alert region speaks it.
 */
export const AuthNotice = ({
  notice,
  rise = true,
}: {
  notice: Notice;
  /** False when it arrives with its content, which is already sliding in: it must not also rise. */
  rise?: boolean;
}) => {
  const { c, type } = useAuthLook();
  const box = useAuthArrive(authRise, rise);
  return (
    <View ref={box}>
      <GlassDeckRecipe
        recipe="well"
        style={{
          flexDirection: 'row',
          alignItems: 'flex-start',
          gap: spec.gap,
          paddingVertical: spec.padY,
          paddingHorizontal: spec.padX,
        }}
      >
        <GdIcon name={notice.icon} color={c.over} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[type.line, { color: c.ink }]}>{notice.text}</Text>
          {notice.reference === undefined ? null : (
            <Text style={[type.reference, { color: c.ink2, marginTop: spec.referenceTop }]}>
              {notice.reference}
            </Text>
          )}
        </View>
      </GlassDeckRecipe>
    </View>
  );
};
