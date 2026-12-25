import { hashKey } from '@tanstack/react-query';
import type { PlanOp } from '@gymos/contracts';
import type { FailedSave } from '../../api/failed-save';

type Words = FailedSave['words'];

const PLAN_NAME: Words = {
  failed: "The plan name wasn't saved.",
  unsure: 'The plan name may not be saved.',
  saved: 'Plan name saved.',
};
const CHANGE: Words = {
  failed: "The change to the plan wasn't saved.",
  unsure: 'The change to the plan may not be saved.',
  saved: 'The change to the plan is saved.',
};
const DRAFT: Words = {
  failed: "The draft wasn't made.",
  unsure: 'The draft may not be ready.',
  saved: 'The draft is ready to review.',
};
const DISCARD: Words = {
  failed: "The draft wasn't discarded.",
  unsure: 'The draft may not be discarded.',
  saved: 'Draft discarded.',
};
const PUBLISH: Words = {
  failed: "The plan wasn't published.",
  unsure: 'The plan may not be published.',
  saved: 'The plan is published.',
};
const PLAN_PDF: Words = {
  failed: "Couldn't prepare the PDF.",
  saved: 'The plan PDF is ready.',
};

const placeOf = (clientId: string) => ({
  name: 'plan' as const,
  href: `/clients/${clientId}/plan`,
});

type SentEdit = { planId: string; ops: readonly PlanOp[] };
type SentMeal = { planId: string; mealIndex: number; day: number };

const isSent = (sent: unknown): sent is { planId: string } =>
  typeof sent === 'object' && sent !== null && 'planId' in sent;
const isSentEdit = (sent: unknown): sent is SentEdit =>
  isSent(sent) && 'ops' in sent && Array.isArray(sent.ops);
const isSentMeal = (sent: unknown): sent is SentMeal =>
  isSent(sent) && 'mealIndex' in sent && 'day' in sent;

const changedBy = (op: PlanOp): readonly (string | number)[] => {
  switch (op.op) {
    case 'set-portion':
    case 'swap':
    case 'remove':
    case 'override-macros':
      return [op.op, op.itemId];
    case 'add':
      return [op.op, op.mealIndex, op.day, op.foodId];
    case 'remove-option':
    case 'fit-amounts':
      return [op.op, op.mealIndex, op.option];
    case 'add-option':
      return [op.op, op.mealIndex];
    case 'apply-day-to-week':
      return [op.op, op.day];
    case 'set-title':
      return [op.op];
  }
};

export const planChangeOf = (sent: unknown): string => {
  if (isSentEdit(sent)) return hashKey([sent.planId, ...sent.ops.map(changedBy)]);
  if (isSentMeal(sent)) return hashKey([sent.planId, 'new-meal', sent.mealIndex, sent.day]);
  throw new Error('A change to a plan was sent without its plan');
};

export const planFailedSaves = (clientId: string) => {
  const place = placeOf(clientId);
  return {
    draft: { words: DRAFT, place, isRepeatSafe: true },
    newMeals: { words: DRAFT, place, isRepeatSafe: false },
    planName: { words: PLAN_NAME, place, isRepeatSafe: true },
    change: { words: CHANGE, place, isRepeatSafe: false, changeOf: planChangeOf },
    discard: { words: DISCARD, place, isRepeatSafe: true },
    publish: { words: PUBLISH, place, isRepeatSafe: false },
    pdf: { words: PLAN_PDF, place, isRepeatSafe: true },
  } satisfies Record<string, FailedSave>;
};
