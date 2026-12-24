import type { RecentClient } from './recent-clients';

export type PaletteOption = {
  id: string;
  kind: 'client' | 'action';
  label: string;
  href: string;
  client?: RecentClient;
};

export const NEW_CLIENT_OPTION_ID = 'action-new-client';

/** Clients first, then the actions: "Check-in <first client>" when there is one, and New client always (O71). */
export const paletteOptions = (clients: readonly RecentClient[]): PaletteOption[] => {
  const first = clients[0];
  return [
    ...clients.map((client) => ({
      id: `client-${client.id}`,
      kind: 'client' as const,
      label: client.name,
      href: `/clients/${client.id}`,
      client,
    })),
    ...(first
      ? [
          {
            id: 'action-check-in',
            kind: 'action' as const,
            label: `Check-in ${first.name}`,
            href: `/clients/${first.id}/check-in`,
            client: first,
          },
        ]
      : []),
    { id: NEW_CLIENT_OPTION_ID, kind: 'action', label: 'New client', href: '/clients/new' },
  ];
};
