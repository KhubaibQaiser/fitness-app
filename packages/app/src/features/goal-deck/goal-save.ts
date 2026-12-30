import type { ApiError, ClientDetail, SaveActiveGoalInput } from '@gymos/contracts';
import type { HeldGoalCalls } from '../../api';
import type { VitalUnits } from '../../lib/vital-reading';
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
  goalAsTry,
  isSameGoal,
  type GoalStart,
  type GoalTry,
  type GoalValues,
} from './goal-deck-values';

type GoalTyped = { edits: Partial<GoalValues>; units: VitalUnits };
type SentGoal = TaskFormSent<GoalTyped, GoalTry[]> & {
  body: SaveActiveGoalInput;
  own: GoalTry;
  opened: GoalTry;
  startOf: (detail: ClientDetail) => GoalStart;
};

const CHANGED_ELSEWHERE: TaskFormAlertWords = {
  title: 'The details changed since you opened this form.',
  sentence:
    'The form shows the newest ones, with your changes on top. Check them, then save again.',
  retry: false,
};

export class GoalChangedError extends StoppedError {
  constructor(readonly newest: GoalStart) {
    super('someone else changed the goal first', CHANGED_ELSEWHERE);
    this.name = 'GoalChangedError';
  }
}

export const GOAL_WORDS = {
  notSaved: "The goal wasn't saved.",
  maybeSaved: 'The goal may not be saved.',
  serverRefused: "The server didn't save it.",
};

const refusal = (error: ApiError): TaskFormAlertWords | null => {
  if (error.code === 'NUTRITION_REFUSAL')
    return {
      title: 'Calories cannot support the minimum macros',
      sentence:
        'The safe calorie target cannot fit minimum protein and fat. Choose a gentler pace.',
      retry: false,
    };
  if (error.code === 'TARGET_WEIGHT_TOO_LOW')
    return { title: GOAL_WORDS.notSaved, sentence: `${error.title}.`, retry: false };
  if (error.code === 'CLIENT_PROFILE_INCOMPLETE')
    return {
      title: GOAL_WORDS.notSaved,
      sentence: 'Complete the client profile first (height and activity).',
      retry: false,
    };
  return null;
};

const RULES: TaskFormRules = { operation: 'goal.saveActive', words: GOAL_WORDS, refusal };

export const goalKept = createKeptValues<TaskFormKept<GoalTyped, GoalTry[]>>();

export const goalHeld = {
  send: ({ filed, save }: HeldGoalCalls, sent: SentGoal) =>
    sendTaskForm(sent, RULES, async ({ goOut }) => {
      const tries = sent.kept.tried ?? [];
      const newest = sent.startOf(await filed());
      if (![sent.opened, ...tries].some((one) => isSameGoal(goalAsTry(newest), one)))
        throw new GoalChangedError(newest);
      goOut([...tries, sent.own]);
      return save(sent.body);
    }),
  onSaved: ({ at, kept }: SentGoal) => {
    if (at !== null) goalKept.forget(at, kept);
  },
};
