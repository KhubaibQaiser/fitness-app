import { onlineManager } from '@tanstack/react-query';
import { ApiError } from '@gymos/contracts';
import { isAlreadySaved, NotSentError } from '../../api/lost-save';
import type { KeptPlace } from '../shell/kept-values';
import type { TaskFormAlertWords } from './components/task-form-alert';
import { mayBeSaved } from './task-form-unanswered';

const STILL_HERE = 'Everything you entered is still here.';

export type TaskFormKept<Typed, Tried> = {
  typed: Typed;
  tried: Tried | null;
  alert: TaskFormAlertWords | null;
  isDropped: boolean;
};

export type TaskFormSent<Typed, Tried> = {
  clientId: string;
  at: KeptPlace | null;
  kept: TaskFormKept<Typed, Tried>;
  isHere: () => boolean;
  isWanted: () => boolean;
  onOut: (isOut: boolean) => void;
};

export type TaskFormRules = {
  operation: string;
  words: { notSaved: string; maybeSaved: string; serverRefused: string };
  refusal?: (error: ApiError) => TaskFormAlertWords | null;
  looksFirst?: boolean;
};

type Found = 'absent' | 'unknown';
type Steps<Tried> = { goOut: (tried: Tried) => void; comeBack: () => void };

export class UnconfirmedError extends Error {
  constructor(
    readonly found: Found,
    override readonly cause?: unknown,
  ) {
    super('nobody knows whether it was saved');
    this.name = 'UnconfirmedError';
  }
}

export class EarlierTryError extends Error {
  constructor(override readonly cause: unknown) {
    super('an earlier try may still be saved');
    this.name = 'EarlierTryError';
  }
}

export class CheckFailedError extends NotSentError {
  constructor(override readonly cause: unknown) {
    super('the check before the save failed', true);
    this.name = 'CheckFailedError';
  }
}

export class StoppedError extends NotSentError {
  constructor(
    message: string,
    readonly alert: TaskFormAlertWords | null,
  ) {
    super(message, true);
    this.name = 'StoppedError';
  }
}

const unsureWords = ({ words }: TaskFormRules, found: Found | null): TaskFormAlertWords => ({
  title: words.maybeSaved,
  sentence: `The save wasn't confirmed${
    found === null
      ? ''
      : found === 'absent'
        ? ", and they aren't in the history yet"
        : ", and the history couldn't be checked"
  }. ${STILL_HERE}`,
  retry: true,
});

const surelyFailedWords = (
  { words, refusal }: TaskFormRules,
  error: unknown,
): TaskFormAlertWords => {
  if (!(error instanceof ApiError))
    return {
      title: words.notSaved,
      sentence: `The connection dropped. ${STILL_HERE}`,
      retry: true,
    };
  return (
    refusal?.(error) ?? {
      title: words.notSaved,
      sentence: `${words.serverRefused} ${STILL_HERE}`,
      retry: true,
    }
  );
};

const earlierTryWords = (rules: TaskFormRules, error: unknown): TaskFormAlertWords => {
  const own = error instanceof ApiError ? (rules.refusal?.(error) ?? null) : null;
  if (own === null) return unsureWords(rules, null);
  return own.title === rules.words.notSaved ? { ...own, title: rules.words.maybeSaved } : own;
};

export const sendTaskForm = async <Typed, Tried, Answer>(
  sent: TaskFormSent<Typed, Tried>,
  rules: TaskFormRules,
  work: (steps: Steps<Tried>) => Promise<Answer>,
): Promise<Answer | null> => {
  const { kept } = sent;
  const earlier = kept.tried;
  const wasOnline = onlineManager.isOnline();
  const progress = { isOut: false };
  const isUnwanted = () => rules.looksFirst !== true && !sent.isWanted();
  const takenBack = () => new NotSentError('the coach took it back before it was sent', false);
  const failed = (error: unknown): unknown => {
    if (error instanceof UnconfirmedError) {
      kept.alert = unsureWords(rules, error.found);
      return error;
    }
    if (progress.isOut && mayBeSaved(error, wasOnline)) {
      kept.alert = unsureWords(rules, null);
      return error;
    }
    if (progress.isOut) kept.tried = earlier;
    const isStopped = error instanceof StoppedError;
    if (kept.tried !== null) {
      kept.alert = isStopped ? error.alert : earlierTryWords(rules, error);
      return error instanceof ApiError && error.status === 401 ? error : new EarlierTryError(error);
    }
    kept.alert = isStopped ? error.alert : surelyFailedWords(rules, error);
    return progress.isOut || !mayBeSaved(error, wasOnline) ? error : new CheckFailedError(error);
  };

  try {
    const answer = await work({
      goOut: (tried) => {
        if (isUnwanted()) throw takenBack();
        kept.tried = tried;
        progress.isOut = true;
        sent.onOut(true);
      },
      comeBack: () => {
        kept.tried = earlier;
        progress.isOut = false;
        sent.onOut(false);
      },
    });
    if (earlier === null && !progress.isOut && isUnwanted()) throw takenBack();
    return answer;
  } catch (error) {
    if (progress.isOut && isAlreadySaved(error)) return null;
    if (earlier === null) {
      if (error instanceof NotSentError && !error.isStillWanted) throw error;
      const isTakenBack = kept.isDropped || error instanceof StoppedError;
      if (!progress.isOut && isUnwanted() && isTakenBack) throw takenBack();
    }
    if (!(error instanceof StoppedError))
      console.error(`[${rules.operation}] failed`, {
        operation: rules.operation,
        clientId: sent.clientId,
        error,
      });
    throw failed(error);
  }
};
