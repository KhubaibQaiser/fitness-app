import type { IntakeDraftInput } from '@gymos/contracts';
import type { FailedSave } from '../../api/failed-save';
import { createKeptValues } from '../shell/kept-values';
import { intakeCalled, intakeMayBeAdded } from './intake-values';

export const DRAFT_NOT_SAVED = "The draft wasn't saved.";
export const DRAFT_MAY_NOT_BE_SAVED = 'The draft may not be saved.';
export const DRAFT_MAY_NOT_BE_DISCARDED = 'The draft may not be discarded.';

export const intakeKept = createKeptValues<IntakeDraftInput>();

export const intakeHref = (draftId: string | null): string =>
  draftId === null ? '/clients/new' : `/clients/new?draft=${draftId}`;

export type IntakeFirstSend = {
  input: IntakeDraftInput;
  idempotencyKey: string;
  draftId: string | null;
};

export const intakeFirstSends = createKeptValues<IntakeFirstSend>();

export const settleNewClient = (coachId: string, draftId: string, sentFrom?: string): void => {
  const at = { coachId, place: intakeHref(null) };
  const first = intakeFirstSends.read(at);
  if (first?.draftId !== draftId) return;
  const kept = intakeKept.read(at);
  if (kept !== undefined && sentFrom !== at.place) intakeKept.forget(at, kept);
  if (intakeKept.read(at) === undefined) intakeFirstSends.forget(at, first);
};

const inNewClient = (draftId: string | null, words: FailedSave['words']): FailedSave => ({
  place: { name: 'New client', href: intakeHref(draftId) },
  words,
  isRepeatSafe: false,
});

export const draftFailedSave = (draftId: string | null) =>
  inNewClient(draftId, {
    failed: DRAFT_NOT_SAVED,
    unsure: DRAFT_MAY_NOT_BE_SAVED,
    saved: 'Draft kept',
  });

export const discardFailedSave = (draftId: string | null) =>
  inNewClient(draftId, {
    failed: "The draft wasn't discarded.",
    unsure: DRAFT_MAY_NOT_BE_DISCARDED,
    saved: 'Draft discarded',
  });

export const createFailedSave = (draftId: string | null, name: string) =>
  inNewClient(draftId, {
    failed: "The client wasn't created.",
    unsure: intakeMayBeAdded(name),
    saved: `${intakeCalled(name)} added`,
  });
