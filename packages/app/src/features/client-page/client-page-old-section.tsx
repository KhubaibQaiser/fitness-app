'use client';

import { View } from 'tamagui';
import { ClientHubHistory } from '../client-detail/client-hub-history';
import type { ClientPageModel } from './use-client-page';

/**
 * History until its own pull request (part 3): the shipped page's section, unchanged, inside the new pane. Its
 * actions open the existing screens.
 */
export const ClientPageOldSection = ({ m }: { m: ClientPageModel }) => (
  <View className="old in">
    <ClientHubHistory
      clientId={m.clientId}
      isPending={m.checkIns.pending}
      isError={m.checkIns.failed}
      items={m.checkIns.items}
      onRetry={m.checkIns.retry}
    />
  </View>
);
