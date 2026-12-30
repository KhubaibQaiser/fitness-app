'use client';

import { Text, View } from 'tamagui';
import { GdIcon, useGdColors } from '@gymos/ui';
import type { AccountModel } from '../../use-account-screen';

/**
 * Who is signed in (Account 5.4, 5.5): the disc with the initials, then the name and the email. The photo
 * upload is not built yet (it needs file storage), so the disc is the doc's no-photo state with no button and
 * no camera badge. While loading the initials are hidden and the words breathe.
 */
export const AccountWho = ({ m }: { m: AccountModel }) => {
  const c = useGdColors();
  return (
    <View className="who">
      {m.who?.initials === null ? (
        <View className="av" aria-hidden>
          <GdIcon name="user" color={c.ink} />
        </View>
      ) : (
        <Text className="av" aria-hidden>
          {m.who?.initials ?? null}
        </Text>
      )}
      <View className="tx">
        <Text render="h2" className="nm">
          {m.who?.name ?? <span className="sk" />}
        </Text>
        <Text render="p" className="em">
          {m.who === undefined ? <span className="sk" /> : m.who.email}
        </Text>
      </View>
    </View>
  );
};
