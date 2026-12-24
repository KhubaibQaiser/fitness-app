'use client';

import { PlanDeckNotSaved } from './plan-deck-not-saved';
import { grams } from './plan-deck-view';
import type { PlanDeckEditModel } from './use-plan-deck-edit';

export const PlanDeckAddingRow = ({ a }: { a: NonNullable<PlanDeckEditModel['adding']> }) => (
  <li aria-busy={a.error === null}>
    <b>{a.name}</b>
    <em>– kcal</em>
    <span className="am">{grams(a.grams)}</span>
    {a.error === null ? null : <PlanDeckNotSaved line={a.error} onRetry={a.retry} />}
  </li>
);
