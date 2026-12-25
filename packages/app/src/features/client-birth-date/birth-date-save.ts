import { onlineManager } from '@tanstack/react-query';
import { ApiError } from '@gymos/contracts';
import type { BirthDateSaved, HeldBirthDateCalls } from '../../api';
import { NotSentError } from '../../api/lost-save';
import { createKeptValues, type KeptPlace } from '../shell/kept-values';
import { CheckFailedError, EarlierTryError } from '../task-form/task-form-send';
import { mayBeSaved } from '../task-form/task-form-unanswered';

export type BirthDateKept = {
  picked: string;
  savedFirst: string | null;
  failure: { words: string; isUnsure: boolean } | null;
  isDropped: boolean;
};
type SentBirthDate = {
  clientId: string;
  at: KeptPlace | null;
  kept: BirthDateKept;
  from: string | null;
  isTriedBefore: boolean;
  isHere: () => boolean;
};

export const BIRTH_DATE_NOT_SAVED = "The date of birth wasn't saved.";
export const BIRTH_DATE_MAYBE_SAVED = 'The date of birth may not be saved.';

export class SavedFirstError extends NotSentError {
  constructor(readonly dob: string) {
    super('another date was saved first', true);
    this.name = 'SavedFirstError';
  }
}

const refusalWords = (error: unknown): string => {
  if (!(error instanceof ApiError)) return 'The connection dropped.';
  if (error.status === 403) return "Your role can't change this client's details.";
  return "The server didn't save it.";
};

export const birthDateKept = createKeptValues<BirthDateKept>();

export const birthDateHeld = {
  send: async (
    { savedFirst, save, reread }: HeldBirthDateCalls,
    { clientId, kept, from, isTriedBefore }: SentBirthDate,
  ): Promise<BirthDateSaved> => {
    if (kept.isDropped) throw new NotSentError('the coach cancelled it', false);
    const { picked } = kept;
    const wasOnline = onlineManager.isOnline();
    let isSent = false;
    try {
      const first = await savedFirst({ picked, from });
      if (first?.isPicked === true) return first;
      if (first !== null) throw new SavedFirstError(first.dob);
      isSent = true;
      return await save(picked);
    } catch (error) {
      if (error instanceof SavedFirstError) {
        kept.savedFirst = error.dob;
        kept.failure = null;
        throw error;
      }
      console.error('[client.birthDate] failed', { clientId, error });
      const isUnknown = mayBeSaved(error, wasOnline);
      const isOpen = isSent ? mayBeSaved(error, isTriedBefore || wasOnline) : isTriedBefore;
      if (!isOpen) {
        kept.failure = {
          words: `${BIRTH_DATE_NOT_SAVED} ${refusalWords(error)}`,
          isUnsure: false,
        };
        throw isSent || !isUnknown ? error : new CheckFailedError(error);
      }
      if ((await reread()) === picked) return { dob: picked, isPicked: true };
      kept.failure = {
        words: `${BIRTH_DATE_MAYBE_SAVED} The save wasn't confirmed.`,
        isUnsure: true,
      };
      throw isUnknown || (error instanceof ApiError && error.status === 401)
        ? error
        : new EarlierTryError(error);
    }
  },
  onSaved: ({ at, kept }: SentBirthDate) => {
    if (at !== null) birthDateKept.forget(at, kept);
  },
};
