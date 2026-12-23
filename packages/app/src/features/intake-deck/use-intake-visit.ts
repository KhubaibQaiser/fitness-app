'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'solito/navigation';
import { useMe } from '../../api';

export type IntakeHold = 'nothing' | 'saving' | 'unsaved';

/** One stay on the intake: a new one starts empty, or from the draft the address named when it began. */
export type IntakeVisit = {
  coachId: string | null;
  resumeId: string | null;
  isWaiting: boolean;
  /** Another draft was asked for while this one is not saved: the address goes back to this one (O476). */
  isRefused: boolean;
  /** The draft of this visit has an id now: the address carries it (O449), so a reload resumes it. */
  onSaved: (draftId: string, onScreen: boolean) => void;
  onHold: (hold: IntakeHold) => void;
  onEnding: (isEnding: boolean) => void;
  /** The coach left with everything saved: the next visit starts afresh. */
  onLeft: () => void;
};

type Visit = {
  key: number;
  coachId: string | null;
  resumeId: string | null;
  own: readonly string[];
  hold: IntakeHold;
  isEnding: boolean;
};

const begin = (key: number, coachId: string | null, asked: string | null): Visit => ({
  key,
  coachId,
  resumeId: asked,
  own: asked === null ? [] : [asked],
  hold: 'nothing',
  isEnding: false,
});

const showInAddress = (draftId: string | undefined) => {
  const shown = new URLSearchParams(window.location.search).get('draft') ?? undefined;
  if (shown === draftId) return;
  window.history.replaceState(
    null,
    '',
    draftId === undefined ? '/clients/new' : `/clients/new?draft=${draftId}`,
  );
};

/**
 * Which intake is on screen, from `?draft=` (O449). Next keeps a page mounted when it is left (`<Activity>`,
 * "Preserving UI state"), so the visit is ended here and not by an unmount. The drafts this visit owns are
 * remembered: putting its own id in the address is not a new visit, another draft's id is.
 */
export const useIntakeVisit = (): IntakeVisit & { key: number } => {
  const asked = useSearchParams<{ draft: string }>()?.get('draft') ?? null;
  const coachId = useMe().data?.userId ?? null;
  const [visit, setVisit] = useState(() => begin(0, coachId, asked));

  const isAnotherCoach = coachId !== null && visit.coachId !== null && coachId !== visit.coachId;
  const isAnotherDraft = asked !== null && !visit.own.includes(asked);
  if (isAnotherCoach || (isAnotherDraft && visit.hold === 'nothing'))
    setVisit(begin(visit.key + 1, coachId, asked));
  else if (coachId !== null && visit.coachId === null) setVisit({ ...visit, coachId });

  const isRefused = isAnotherDraft && visit.hold === 'unsaved';
  const ownDraft = visit.own.at(-1);
  useEffect(() => {
    if (isRefused) showInAddress(ownDraft);
  }, [isRefused, ownDraft]);

  const change = (next: (v: Visit) => Visit) =>
    setVisit((v) => (v.key === visit.key ? next(v) : v));
  return {
    key: visit.key,
    coachId: visit.coachId,
    resumeId: visit.resumeId,
    isWaiting: visit.isEnding && (asked === null || isAnotherDraft),
    isRefused,
    onSaved: (id, onScreen) => {
      change((v) => (v.own.includes(id) ? v : { ...v, own: [...v.own, id] }));
      if (onScreen) showInAddress(id);
    },
    onHold: (hold) => change((v) => (v.hold === hold ? v : { ...v, hold })),
    onEnding: (isEnding) => change((v) => (v.isEnding === isEnding ? v : { ...v, isEnding })),
    onLeft: () => change((v) => begin(v.key + 1, v.coachId, null)),
  };
};
