import { ApiError, type DietaryPreview, type Restriction } from '@gymos/contracts';
import type { HeldDietaryCalls } from '../../api';
import { createKeptValues } from '../shell/kept-values';
import type { TaskFormAlertWords } from '../task-form/components/task-form-alert';
import {
  sendTaskForm,
  StoppedError,
  type TaskFormKept,
  type TaskFormRules,
  type TaskFormSent,
} from '../task-form/task-form-send';
import {
  dietaryApplied,
  dietaryChanged,
  dietaryLabel,
  dietaryMayBeTakenOff,
  dietaryPutBack,
  dietaryRebased,
  dietaryUnsaved,
  type DietaryEdits,
  type DietaryTry,
} from './dietary-edits';
import { andList, isSameImpact } from './dietary-impact';

type Plan = DietaryPreview['plan'];
type DietaryTyped = { edits: DietaryEdits };
type DietaryTried = DietaryTry & { plan: Plan };
type SentDietary = TaskFormSent<DietaryTyped, DietaryTried> & { agreed: DietaryPreview | null };
export type DietaryAnswer = { plan: Plan; mustReadPlan: boolean } | null;

export const DIETARY_WORDS = {
  notSaved: "The dietary profile wasn't saved.",
  maybeSaved: 'The dietary profile may not be saved.',
  serverRefused: "The server didn't save it.",
};

const CHANGED_ELSEWHERE: TaskFormAlertWords = {
  title: DIETARY_WORDS.notSaved,
  sentence: 'Someone else is changing it too. Everything you entered is still here.',
  retry: true,
};
const DETAILS_CHANGED: TaskFormAlertWords = {
  title: 'The details changed since you opened this form.',
  sentence: 'The form shows the newest ones. Check them, then save again.',
  retry: false,
};
const detailsChanged = (unsaved: readonly Restriction[]): TaskFormAlertWords =>
  unsaved.length === 0
    ? DETAILS_CHANGED
    : {
        ...DETAILS_CHANGED,
        sentence: `${andList.format(unsaved.map(dietaryLabel))} ${
          unsaved.length === 1 ? "isn't" : "aren't"
        } saved yet. Check the list, then save again.`,
      };

export const isDietaryChangedElsewhere = (error: unknown): boolean =>
  error instanceof ApiError && error.code === 'DIETARY_PROFILE_CHANGED';

export class DietaryRebasedError extends StoppedError {
  constructor(
    readonly edits: DietaryEdits,
    unsaved: readonly Restriction[],
  ) {
    super('someone else changed the list first', detailsChanged(unsaved));
    this.name = 'DietaryRebasedError';
  }
}

export class PlanHoldError extends StoppedError {
  constructor(readonly impact: DietaryPreview) {
    super('the save would put the plan on hold', null);
    this.name = 'PlanHoldError';
  }
}

const RULES: TaskFormRules = {
  operation: 'dietary.put',
  words: DIETARY_WORDS,
  refusal: (error) => (isDietaryChangedElsewhere(error) ? CHANGED_ELSEWHERE : null),
};

const lookAtNewest = async (
  { filed, preview }: HeldDietaryCalls,
  edits: DietaryEdits,
  tried: DietaryTried | null,
) => {
  const { version, restrictions: newest } = await filed();
  const isStillOut = tried !== null && tried.version === version;
  const hasMoved = tried !== null && !isStillOut;
  const putBack = hasMoved ? dietaryPutBack(newest, edits, tried.restrictions) : [];
  const mustCheck =
    putBack.length > 0 ||
    (hasMoved && dietaryMayBeTakenOff({ version, restrictions: newest }, edits, tried));
  if (mustCheck) {
    const rebased = dietaryRebased(newest, edits, putBack);
    throw new DietaryRebasedError(rebased, dietaryUnsaved(newest, rebased));
  }
  const isNew = isStillOut || dietaryChanged(newest, edits);
  const next = dietaryApplied(newest, edits);
  const impact = isNew || tried !== null ? await preview(next) : null;
  return { next, newest, version, isNew, impact };
};

export const dietaryKept = createKeptValues<TaskFormKept<DietaryTyped, DietaryTried>>();

export const dietaryHeld = {
  send: (calls: HeldDietaryCalls, sent: SentDietary): Promise<DietaryAnswer> =>
    sendTaskForm(sent, RULES, async ({ goOut, comeBack }) => {
      const { agreed, kept } = sent;
      const attempt = async (isFirst: boolean): Promise<DietaryAnswer> => {
        const { tried } = kept;
        const { next, newest, version, isNew, impact } = await lookAtNewest(
          calls,
          kept.typed.edits,
          tried,
        );
        const isHeld = impact?.planFlagged === true;
        if (!isNew && !isHeld)
          return {
            plan: impact?.plan === null ? (tried?.plan ?? null) : null,
            mustReadPlan: false,
          };
        if (impact !== null && isHeld && (agreed === null || !isSameImpact(agreed, impact)))
          throw new PlanHoldError(impact);
        const plan = impact !== null && isHeld ? impact.plan : null;
        goOut({ restrictions: next, version, madeFrom: newest, plan: plan ?? tried?.plan ?? null });
        try {
          const { planFlagged } = await calls.save({ restrictions: next, version });
          return { plan: planFlagged ? plan : null, mustReadPlan: planFlagged };
        } catch (error) {
          if (!isFirst || !isDietaryChangedElsewhere(error) || !sent.isWanted()) throw error;
          comeBack();
          return attempt(false);
        }
      };
      return attempt(true);
    }),
  onSaved: ({ at, kept }: SentDietary) => {
    if (at !== null) dietaryKept.forget(at, kept);
  },
};
