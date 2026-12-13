'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { ClientsDeck } from '@gymos/app/features/clients/clients-deck';

/** The deck, drawn from the URL: which client's page is open. */
export const ClientsUrlDeck = ({ children }: { children: ReactNode }) => (
  <ClientsDeck pathname={usePathname()}>{children}</ClientsDeck>
);
