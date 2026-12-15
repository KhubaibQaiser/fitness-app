'use client';

import { useClientGuard } from './use-client-guard';

/** Draws nothing; sends the page to the not-found screen when the client in the address does not exist for this coach. */
export const ClientGuard = ({ clientId }: { clientId: string }) => {
  useClientGuard(clientId);
  return null;
};
