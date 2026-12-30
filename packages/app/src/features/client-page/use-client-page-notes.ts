import { useClientNotes } from '../../api';
import { useOutOfDate } from '../../glass-deck/gd-out-of-date/use-out-of-date';
import type { NotesState } from './components/client-page-notes/client-page-notes';

export const useClientPageNotes = (clientId: string): NotesState => {
  const notes = useClientNotes(clientId);
  const outOfDate = useOutOfDate(notes);
  return {
    items: notes.data?.items ?? [],
    pending: notes.isPending,
    failed: notes.isLoadingError,
    retry: () => void notes.refetch(),
    outOfDate,
  };
};
