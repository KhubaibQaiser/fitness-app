import { hashKey, onlineManager } from '@tanstack/react-query';
import type { HeldVitalsCalls } from '../../api';
import { isAlreadySaved, NotSentError } from '../../api/lost-save';
import { isSameUnits, type VitalUnits } from '../../lib/vital-reading';
import { createKeptValues, type KeptPlace } from '../shell/kept-values';
import {
  EarlierTryError,
  sendTaskForm,
  StoppedError,
  UnconfirmedError,
  type TaskFormKept,
  type TaskFormRules,
  type TaskFormSent,
} from '../task-form/task-form-send';
import { mayBeSaved } from '../task-form/task-form-unanswered';
import type { VitalsPress } from './vitals-form-date';
import type { VitalsValues } from './vitals-form-fields';
import { vitalsOnFile } from './vitals-on-file';

type VitalsBody = Record<string, number | string>;
type VitalsTry = { body: VitalsBody; known: ReadonlySet<string> };
type VitalsTyped = {
  entry: string;
  values: VitalsValues;
  day: string;
  pressed: VitalsPress;
  units: VitalUnits;
};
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

const isSame = (a: VitalsTry, b: VitalsTry) => hashKey([a.body]) === hashKey([b.body]);

const isSentVitals = (sent: unknown): sent is SentVitals =>
  typeof sent === 'object' && sent !== null && 'clientId' in sent && 'kept' in sent;

export const vitalsChangeOf = (sent: unknown): string => {
  if (!isSentVitals(sent)) throw new Error('Vitals were sent without their entry');
  return hashKey(['vitals', sent.clientId, sent.kept.typed.entry]);
};

const entries = { made: 0 };
export const newVitalsEntry = (): string => `vitals-${(entries.made += 1)}`;

type KeptEntry = TaskFormKept<VitalsTyped, VitalsTry>;
const unsaved = createKeptValues<{ entries: readonly KeptEntry[] }>();

export const vitalsKept = {
  keep: (at: KeptPlace, kept: KeptEntry): void => {
    const entries = unsaved.read(at)?.entries ?? [];
    const isCorrected = entries.some((one) => one.typed.entry === kept.typed.entry);
    unsaved.keep(at, {
      entries: isCorrected
        ? entries.map((one) => (one.typed.entry === kept.typed.entry ? kept : one))
        : [...entries, kept],
    });
  },
  oldest: (at: KeptPlace, units: VitalUnits): KeptEntry | undefined =>
    unsaved
      .read(at)
      ?.entries.find((one) => one.alert !== null && isSameUnits(one.typed.units, units)),
  forget: (at: KeptPlace, kept: KeptEntry): void => {
    const now = unsaved.read(at);
    if (now !== undefined) unsaved.keep(at, { entries: now.entries.filter((one) => one !== kept) });
  },
};

export const stillUnsaved = ({ tried }: KeptEntry): Error => {
  const cause = new NotSentError('another entry is still not saved', true);
  return tried === null ? cause : new EarlierTryError(cause);
};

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
          if (isSame(kept.tried, now)) return null;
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
