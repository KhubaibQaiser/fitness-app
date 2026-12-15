'use client';

import { useParams } from 'next/navigation';
import { ClientGuard } from './client-guard';

/** The client in the address, if the route has one: the guard sits in the group layouts, which every client route shares. */
export const ClientRouteGuard = () => {
  const { clientId } = useParams<{ clientId?: string }>();
  return clientId === undefined ? null : <ClientGuard clientId={clientId} />;
};
