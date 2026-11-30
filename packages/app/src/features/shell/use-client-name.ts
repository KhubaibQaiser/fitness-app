'use client';

import { useEffect } from 'react';
import { useClientDetail } from '../../api';
import { rememberClient } from './recent-clients';

/** The client's name for the breadcrumbs and the phone title; a visited hub joins the palette's recents. */
export const useClientName = (clientId: string): string => {
  const detail = useClientDetail(clientId);
  const name = detail.data?.client.name;
  useEffect(() => {
    if (name) rememberClient({ id: clientId, name });
  }, [clientId, name]);
  return name ?? 'Client';
};
