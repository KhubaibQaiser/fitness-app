'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'solito/navigation';
import { useMe } from '../../api';
import { useNewIntakeAsked } from './intake-new-asked';

export type IntakeHold = 'nothing' | 'saving' | 'unsaved';

/** One stay on the intake: a new one starts empty, or from the draft the address named when it began. */
export type IntakeVisit = {
  coachId: string | null;
  resumeId: string | null;
  isWaiting: boolean;
  refused: 'draft' | 'new' | null;
  /** The draft of this visit has an id now: the address carries it (O449), so a reload resumes it. */
  onSaved: (draftId: string, onScreen: boolean) => void;
  onHold: (hold: IntakeHold) => void;
  onEnding: (isEnding: boolean) => void;
  /** The coach left with everything saved: the next visit starts afresh. */
  onLeft: () => void;
};

type Visit = {
  key: number;
  newAsked: number;
  coachId: string | null;
  resumeId: string | null;
  own: readonly string[];
  leftDraft: string | null;
  hold: IntakeHold;
  isEnding: boolean;
};

const begin = (
  key: number,
  coachId: string | null,
  asked: string | null,
  newAsked: number,
): Visit => ({
  key,
  newAsked,
  coachId,
  resumeId: asked,
  own: asked === null ? [] : [asked],
  leftDraft: null,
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
  const newAsked = useNewIntakeAsked();
  const [visit, setVisit] = useState(() => begin(0, coachId, asked, newAsked));

  const isAnotherCoach = coachId !== null && visit.coachId !== null && coachId !== visit.coachId;
  const isNew = newAsked !== visit.newAsked;
  const isAnotherDraft = asked !== null && asked !== visit.leftDraft && !visit.own.includes(asked);
  const isAnother = isNew || isAnotherDraft;
  if (isAnotherCoach || (isAnother && visit.hold === 'nothing')) {
    const isEmpty = isNew && !isAnotherDraft;
    const next = begin(visit.key + 1, coachId, isEmpty ? null : asked, newAsked);
    setVisit(isEmpty ? { ...next, leftDraft: asked } : next);
  } else if (visit.leftDraft !== null && asked !== visit.leftDraft)
    setVisit({ ...visit, leftDraft: null });
  else if (coachId !== null && visit.coachId === null) setVisit({ ...visit, coachId });

  const change = (next: (v: Visit) => Visit) =>
    setVisit((v) => (v.key === visit.key ? next(v) : v));

  const refused = !isAnother || visit.hold !== 'unsaved' ? null : isNew ? 'new' : 'draft';
  const ownDraft = visit.own.at(-1);
  useEffect(() => {
    if (refused === null) return;
    showInAddress(ownDraft);
    change((v) => ({ ...v, newAsked }));
  }, [refused, ownDraft]);

  return {
    key: visit.key,
    coachId: visit.coachId,
    resumeId: visit.resumeId,
    isWaiting: visit.isEnding && (asked === null || isAnotherDraft),
    refused,
    onSaved: (id, onScreen) => {
      change((v) => (v.own.includes(id) ? v : { ...v, own: [...v.own, id] }));
      if (onScreen) showInAddress(id);
    },
    onHold: (hold) => change((v) => (v.hold === hold ? v : { ...v, hold })),
    onEnding: (isEnding) => change((v) => (v.isEnding === isEnding ? v : { ...v, isEnding })),
    onLeft: () => change((v) => begin(v.key + 1, v.coachId, null, newAsked)),
  };
};
