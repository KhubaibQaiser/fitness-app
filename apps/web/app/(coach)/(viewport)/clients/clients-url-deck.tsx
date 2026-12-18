'use client';

import { usePathname } from 'next/navigation';
import { ClientsDeck } from '@gymos/app/features/clients/clients-deck';
import { clientsDeckRoute } from '@gymos/app/features/clients/clients-deck-route';
import { ClientGate } from '../../../../components/client-gate';

/**
 * The deck, drawn from the URL: which client's page is open. On a client's page (its four sections; check-in has its
 * own gate), an unknown, foreign or malformed client id draws the coach 404 in the deck's place (ADR-0028 O365).
 */
export const ClientsUrlDeck = () => {
  const pathname = usePathname();
  const { openId } = clientsDeckRoute(pathname);
  const deck = <ClientsDeck pathname={pathname} />;
  return openId === null ? deck : <ClientGate clientId={openId}>{deck}</ClientGate>;
};
