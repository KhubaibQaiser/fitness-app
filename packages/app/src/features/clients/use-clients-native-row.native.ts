import type { RosterRow } from '@gymos/contracts';
import { useGdColors } from '@gymos/ui';
import { clientsRowView } from './clients-copy';

/** A native row's colours and words: the client's name and status line, or null for a place still waiting. */
export const useClientsNativeRow = (row: RosterRow | null, today: string) => ({
  c: useGdColors(),
  view: row === null ? null : { name: row.name, ...clientsRowView(row, today) },
});
