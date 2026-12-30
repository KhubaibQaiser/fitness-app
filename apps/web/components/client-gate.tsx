'use client';

import { type ReactNode } from 'react';
import { NotFoundDeckScreen } from '@gymos/app/features/not-found/not-found-deck-screen';
import { useClientGone } from './use-client-gone';

/**
 * Draws the coach 404 screen in place of `children` when the client (or saved check-in) in the address is unknown,
 * foreign or malformed (ADR-0028 O365). It does not throw `notFound()`: Next documents that only for server code, and
 * the status is 200 either way (the data loads in the browser); `noindex` comes from the coach layout's metadata.
 */
export const ClientGate = ({
  clientId,
  checkInId,
  children,
}: {
  clientId: string | null;
  checkInId?: string;
  children: ReactNode;
}) => (useClientGone(clientId, checkInId) ? <NotFoundDeckScreen signedIn /> : children);
