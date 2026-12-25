import { ApiError } from '@gymos/contracts';
import type { ClientDetail, PlanDiff, PlanDrift, PlanWithItems } from '@gymos/contracts';
import { unanswered } from './plan-deck-draft';
import { rulesBlocked } from './plan-deck-rules';
import { allergenWord, isNetworkError, plural } from './plan-deck-view';

const both = new Intl.ListFormat('en-GB', { type: 'conjunction' });

const changeWords = (entries: PlanDiff['entries']): string => {
  const of = (kind: PlanDiff['entries'][number]['kind']) =>
    entries.filter((e) => e.kind === kind).length;
  const parts = [
    { n: of('portion'), what: 'portion', done: 'resized' },
    { n: of('added'), what: 'food', done: 'added' },
    { n: of('removed'), what: 'food', done: 'removed' },
  ].filter((p) => p.n > 0);
  return parts.length === 0
    ? 'None'
    : parts.map((p) => `${plural(p.n, p.what)} ${p.done}`).join(', ');
};

export const planReview = ({
  detail,
  plan: { plan },
  drift,
  diff,
}: {
  detail: ClientDetail;
  plan: PlanWithItems;
  drift: PlanDrift;
  diff: PlanDiff | null;
}) => {
  if (plan.status !== 'DRAFT' && plan.status !== 'NEEDS_REVIEW') return null;
  const waiting = plan.status === 'NEEDS_REVIEW';
  const live = detail.plans.find((p) => p.status === 'PUBLISHED' && p.id !== plan.id) ?? null;
  const older = detail.plans
    .filter((p) => p.status === 'DRAFT' && p.version < plan.version)
    .map((p) => String(p.version))
    .reverse();
  const { conflicts, solvedWith } = drift.allergens;
  const bad = new Set(conflicts.map((c) => `${c.mealIndex}.${c.day}`)).size;
  const kinds = [...new Set(conflicts.map((c) => allergenWord(c.allergen)))];
  const allergy =
    bad === 0
      ? null
      : `${plural(bad, 'option')} ${bad === 1 ? 'contains' : 'contain'} ${both.format(kinds)}. Replace ${bad === 1 ? 'it' : 'them'} first; a plan with an allergen cannot be published.`;
  const blocked = [allergy, rulesBlocked(drift.ruleConflicts)].filter((line) => line !== null);
  const off = drift.options.filter((o) => !o.inRange);
  const unchecked = off.length > 0 && off.every((o) => o.aboutKcal === null);
  const from = plan.checkIn === null ? null : (diff?.live ?? null);
  return {
    label: waiting ? 'Review plan' : 'Review and publish',
    hint: `Version ${plan.version} for ${detail.client.name}. ${
      live !== null || waiting
        ? 'It replaces the version the client has now.'
        : 'It becomes the plan the client follows.'
    }${older.length === 0 ? '' : ` Draft ${older.length === 1 ? 'version' : 'versions'} ${both.format(older)} will be closed.`}`,
    blocked: blocked.length === 0 ? null : blocked.join(' '),
    rows: [
      {
        label: 'Options in range',
        value: unchecked ? 'Not checked' : `${drift.optionsInRange} of ${drift.options.length}`,
      },
      {
        label: 'Allergy check',
        value: solvedWith === null ? 'Passed, after fitting' : 'Passed, before and after fitting',
      },
      ...(from === null || diff === null
        ? []
        : [{ label: `Changes from version ${from.version}`, value: changeWords(diff.entries) }]),
    ],
    outside:
      off.length === 0
        ? null
        : `Publish with ${plural(off.length, 'option')} ${unchecked ? 'not checked against a range' : 'outside the range'}`,
    publish: `Publish version ${plan.version}`,
    published: `Version ${plan.version} published.${live === null ? '' : ` Version ${live.version} replaced.`}`,
  };
};

export type PlanReview = NonNullable<ReturnType<typeof planReview>>;

const GONE = new Set(['PLAN_NOT_PUBLISHABLE', 'NOT_FOUND']);
const CHANGED = new Set([
  'ALLERGEN_CONFLICT',
  'FOOD_RULE_CONFLICT',
  'DRIFT_ACK_REQUIRED',
  'PLAN_EMPTY',
  'PLAN_CHANGED',
]);

export const publishFailure = (
  error: unknown,
): { kind: 'moved' } | { kind: 'failed'; line: string; reread: boolean } => {
  if (error instanceof ApiError && GONE.has(error.code)) return { kind: 'moved' };
  if (error instanceof ApiError && CHANGED.has(error.code))
    return {
      kind: 'failed',
      line: 'Not published: the plan or its checks have changed. Look at it again.',
      reread: true,
    };
  return isNetworkError(error)
    ? { kind: 'failed', line: 'The connection dropped. Try again.', reread: true }
    : { kind: 'failed', line: 'Something went wrong. Try again.', reread: unanswered(error) };
};
