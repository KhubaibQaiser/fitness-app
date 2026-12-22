'use client';

import { useState } from 'react';
import { useSearchParams } from 'solito/navigation';

/** One stay on the intake: a new one starts empty, or from the draft the address named when it began. */
export type IntakeVisit = {
  resumeId: string | null;
  /** The draft of this visit has an id now: the address carries it (O449), so a reload resumes it. */
  onSaved: (draftId: string) => void;
  /** The coach left with everything saved: the next visit starts afresh. */
  onLeft: () => void;
};

/**
 * Which intake is on screen, from `?draft=` (O449). Next keeps a page mounted when it is left (`<Activity>`,
 * "Preserving UI state"), so the visit is ended here and not by an unmount. The drafts this visit owns are
 * remembered: putting its own id in the address is not a new visit, another draft's id is.
 */
export const useIntakeVisit = (): IntakeVisit & { key: number } => {
  const asked = useSearchParams<{ draft: string }>()?.get('draft') ?? null;
  const [visit, setVisit] = useState({ key: 0, resumeId: asked, own: [asked] });
  if (asked !== null && !visit.own.includes(asked))
    setVisit({ key: visit.key + 1, resumeId: asked, own: [asked] });
  return {
    key: visit.key,
    resumeId: visit.resumeId,
    onSaved: (id) => {
      setVisit((v) => (v.own.includes(id) ? v : { ...v, own: [...v.own, id] }));
      // Only when it changes: a replace would call off a navigation the coach has just started.
      if (new URLSearchParams(window.location.search).get('draft') !== id)
        window.history.replaceState(null, '', `/clients/new?draft=${id}`);
    },
    onLeft: () => setVisit((v) => ({ key: v.key + 1, resumeId: null, own: [] })),
  };
};
