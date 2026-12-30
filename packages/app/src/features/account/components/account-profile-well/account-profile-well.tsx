'use client';

import { Text, View } from 'tamagui';
import { GdWellSection } from '../../../../glass-deck/gd-well-section/gd-well-section';
import type { AccountModel } from '../../use-account-screen';

/**
 * Profile (Account 5.11), read only: the workspace and the roles in words. No route changes them, so no
 * chevrons. The Phone row waits for `/v1/me` to return the phone (10.2), so it is not drawn yet.
 */
export const AccountProfileWell = ({ m }: { m: AccountModel }) => (
  <GdWellSection icon="user" title="Profile">
    <View render="ul" className="kv">
      <View render="li">
        <Text className="k">Workspace</Text>
        <Text className="v">{m.who?.org ?? <span className="sk" />}</Text>
      </View>
      <View render="li">
        <Text className="k">Role</Text>
        <Text className="v">{m.who?.roles ?? <span className="sk" />}</Text>
      </View>
    </View>
  </GdWellSection>
);
