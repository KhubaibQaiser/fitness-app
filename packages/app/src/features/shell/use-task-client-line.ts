'use client';

import { useClientDetail } from '../../api';

/** The client line's data: the client, its severe allergies, and a failed first load with its retry. */
export const useTaskClientLine = (clientId: string) => {
  const detail = useClientDetail(clientId);
  return {
    client: detail.data?.client,
    severe: (detail.data?.dietaryProfile?.restrictions ?? []).filter(
      (r) => r.type === 'ALLERGY_SEVERE',
    ),
    // A failed background refetch keeps the last good client on screen.
    failed: detail.data === undefined && detail.isError,
    retry: () => void detail.refetch(),
  };
};
