import { onlineManager } from '@tanstack/react-query';
import type { HeldVitalsCalls } from '../../api';
import { isAlreadySaved } from '../../api/lost-save';
import type { VitalUnits } from '../../lib/vital-reading';
import { createKeptValues } from '../shell/kept-values';
import {
  sendTaskForm,
  StoppedError,
  UnconfirmedError,
  type TaskFormKept,
  type TaskFormRules,
  type TaskFormSent,
} from '../task-form/task-form-send';
import { mayBeSaved } from '../task-form/task-form-unanswered';
import type { VitalsValues } from './vitals-form-fields';
import { vitalsOnFile } from './vitals-on-file';

type VitalsBody = Record<string, number | string>;
type VitalsTry = { body: VitalsBody; known: ReadonlySet<string> };
type VitalsTyped = { entry: string; values: VitalsValues; day: string; units: VitalUnits };
type SentVitals = TaskFormSent<VitalsTyped, VitalsTry> & { now: VitalsTry };

export const VITALS_WORDS = {
  notSaved: "The vitals weren't saved.",
  maybeSaved: 'The vitals may not be saved.',
  serverRefused: "The server didn't save them.",
};
const RULES: TaskFormRules = {
  operation: 'vitals.record',
  words: VITALS_WORDS,
  looksFirst: true,
};
const FIRST_TRY_SAVED = {
  title: 'Your first try was saved.',
  sentence: 'It has the values from before your last change. Saving again adds a second reading.',
  retry: false,
};

const isSame = (a: VitalsBody, b: VitalsBody) => {
  const [x, y] = [new Map(Object.entries(a)), new Map(Object.entries(b))];
  return x.size === y.size && [...x].every(([key, value]) => y.get(key) === value);
};

const isSentVitals = (sent: unknown): sent is SentVitals =>
  typeof sent === 'object' && sent !== null && 'kept' in sent && 'now' in sent;

export const vitalsEntryOf = (sent: unknown): string => {
  if (!isSentVitals(sent)) throw new Error('Vitals were sent without their entry');
  return sent.kept.typed.entry;
};

const entries = { made: 0 };
export const newVitalsEntry = (): string => `vitals-${(entries.made += 1)}`;

export const vitalsKept = createKeptValues<TaskFormKept<VitalsTyped, VitalsTry>>();

export const vitalsHeld = {
  send: ({ record, onFile }: HeldVitalsCalls, sent: SentVitals) => {
    const lookFor = async ({ body, known }: VitalsTry) => {
      try {
        return vitalsOnFile(await onFile(), known, body) ? 'saved' : 'absent';
      } catch (error) {
        console.error('[vitals.record] check failed', { clientId: sent.clientId, error });
        return 'unknown';
      }
    };
    return sendTaskForm(sent, RULES, async ({ goOut }) => {
      const { kept, now } = sent;
      if (kept.tried !== null) {
        const found = await lookFor(kept.tried);
        if (found === 'unknown') throw new UnconfirmedError(found);
        if (found === 'saved') {
          if (isSame(kept.tried.body, now.body)) return null;
          kept.tried = null;
          throw new StoppedError('the first try was saved', FIRST_TRY_SAVED);
        }
      }
      goOut(now);
      const wasOnline = onlineManager.isOnline();
      try {
        return await record(now.body);
      } catch (error) {
        if (isAlreadySaved(error) || !mayBeSaved(error, wasOnline)) throw error;
        const found = await lookFor(now);
        if (found === 'saved') return null;
        throw new UnconfirmedError(found, error);
      }
    });
  },
  onSaved: ({ at, kept }: SentVitals) => {
    if (at !== null) vitalsKept.forget(at, kept);
  },
};
