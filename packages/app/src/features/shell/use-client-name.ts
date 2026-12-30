'use client';

import { useEffect } from 'react';
import { useClientDetail, useMe } from '../../api';
import { rememberClient } from './recent-clients';

/** The client's name for the breadcrumbs and the phone title; a visited hub joins the palette's recents. */
export const useClientName = (clientId: string): string => {
  const detail = useClientDetail(clientId);
  const userId = useMe().data?.userId;
  const name = detail.data?.client.name;
  useEffect(
    function rememberNamedClient() {
      if (name && userId !== undefined) rememberClient(userId, { id: clientId, name });
    },
    [clientId, name, userId],
  );
  return name ?? 'Client';
};
