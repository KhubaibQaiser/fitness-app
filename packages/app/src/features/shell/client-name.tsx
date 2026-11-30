'use client';

import { Text } from '@gymos/ui';
import { useClientName } from './use-client-name';

export const ClientName = ({ clientId, current }: { clientId: string; current?: boolean }) => (
  <Text
    color="fgPrimary"
    fontWeight={current ? '600' : '500'}
    numberOfLines={1}
    {...(current ? { 'aria-current': 'page' as const } : {})}
  >
    {useClientName(clientId)}
  </Text>
);
