'use client';

import { usePathname } from 'next/navigation';
import { ClientsDeck } from '@gymos/app/features/clients/clients-deck';

/** The deck, drawn from the URL: which client's page is open. */
export const ClientsUrlDeck = () => <ClientsDeck pathname={usePathname()} />;
