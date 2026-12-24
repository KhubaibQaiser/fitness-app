'use client';

import { PlanDeckNotSaved } from './plan-deck-not-saved';
import type { PlanDeckEditModel } from './use-plan-deck-edit';

export const PlanDeckAddingRow = ({ a }: { a: NonNullable<PlanDeckEditModel['adding']> }) => (
  <li aria-busy={a.error === null}>
    <b>{a.name}</b>
    <em>– kcal</em>
    <span className="am">{a.amount}</span>
    {a.error === null ? null : <PlanDeckNotSaved line={a.error} onRetry={a.retry} />}
  </li>
);
