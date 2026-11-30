'use client';

import type { ComponentProps } from 'react';
import { Text } from '@gymos/ui';
import { useClientName } from './use-client-name';

/** The client's name: a breadcrumb (`current` on the last one), or a title in the caller's text style. */
export const ClientName = ({
  clientId,
  current,
  ...text
}: { clientId: string; current?: boolean } & Omit<ComponentProps<typeof Text>, 'children'>) => (
  <Text
    color="fgPrimary"
    fontWeight={current ? '600' : '500'}
    numberOfLines={1}
    {...(current ? { 'aria-current': 'page' as const } : {})}
    {...text}
  >
    {useClientName(clientId)}
  </Text>
);
