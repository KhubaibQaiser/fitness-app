import { useEffect } from 'react';
import type { RosterRow } from '@gymos/contracts';
import { useGdColors } from '@gymos/ui';
import { clientsRowView } from './clients-copy';

/**
 * A native row's colours and words (the client's name and status line, or null for a place still waiting), and
 * the word that a client's row has mounted, so its entrance plays once.
 */
export const useClientsNativeRow = (
  row: RosterRow | null,
  today: string,
  onShown: (id: string) => void,
) => {
  const id = row?.id ?? null;
  useEffect(() => {
    if (id !== null) onShown(id);
  }, [id, onShown]);
  return {
    c: useGdColors(),
    view: row === null ? null : { name: row.name, ...clientsRowView(row, today) },
  };
};
