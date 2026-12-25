'use client';

import { type ReactNode } from 'react';
import { NotFoundDeckScreen } from '@gymos/app/features/not-found/not-found-deck-screen';
import type { NotFoundPlacement } from '@gymos/app/features/not-found/not-found-spec';
import { useClientGone } from './use-client-gone';

/**
 * Draws the coach 404 screen in place of `children` when the client (or saved check-in) in the address is unknown,
 * foreign or malformed (ADR-0028 O365). It does not throw `notFound()`: Next documents that only for server code, and
 * the status is 200 either way (the data loads in the browser); `noindex` comes from the coach layout's metadata.
 */
export const ClientGate = ({
  clientId,
  checkInId,
  placement,
  children,
}: {
  clientId: string | null;
  checkInId?: string;
  /** Passed straight to the screen, which owns the default (the window): `panel` inside the old panel's frame. */
  placement?: NotFoundPlacement | undefined;
  children: ReactNode;
}) =>
  useClientGone(clientId, checkInId) ? (
    <NotFoundDeckScreen signedIn placement={placement} />
  ) : (
    children
  );
