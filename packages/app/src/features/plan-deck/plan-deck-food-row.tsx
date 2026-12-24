'use client';

import { View } from 'tamagui';
import { GdIcon } from '@gymos/ui';
import { PlanDeckCount } from './plan-deck-count';
import { PlanDeckNotSaved } from './plan-deck-not-saved';
import { PlanDeckStepper } from './plan-deck-stepper';
import { grams, type PlanDeckSheetRow } from './plan-deck-view';
import type { PlanDeckEditModel } from './use-plan-deck-edit';

export const PlanDeckFoodRow = ({
  row: r,
  edit,
  only,
}: {
  row: PlanDeckSheetRow;
  edit: PlanDeckEditModel | null;
  only: boolean;
}) => {
  const save = edit?.saveOf(r) ?? null;
  const locked = save !== null && save.kind !== 'amount' && save.error === null;
  return (
    <li aria-busy={save !== null && save.error === null}>
      <b>{r.name}</b>
      <em>
        <PlanDeckCount value={r.kcal} />
      </em>
      {edit === null ? (
        <span className="am">{grams(r.grams)}</span>
      ) : (
        <View className="ctl">
          <PlanDeckStepper
            food={r.name}
            amount={edit.amountOf(r)}
            locked={locked}
            onStep={(direction) => edit.step(r, direction)}
          />
          <span className="tools">
            <button
              type="button"
              className="lnk"
              data-focus={`swap-${r.id}`}
              aria-label={`${r.allergen === null ? 'Swap' : 'Replace'} ${r.name}`}
              aria-disabled={edit.reshaping || undefined}
              onClick={() => edit.startSwap(r)}
            >
              <GdIcon name="swap" use="wellHeading" color="currentColor" />
              {r.allergen === null ? 'Swap' : 'Replace'}
            </button>
            {only ? null : (
              <button
                type="button"
                className="lnk"
                aria-label={`Remove ${r.name}`}
                aria-disabled={edit.reshaping || undefined}
                onClick={() => edit.remove(r)}
              >
                <GdIcon name="x" use="wellHeading" color="currentColor" />
              </button>
            )}
          </span>
        </View>
      )}
      {r.allergen === null ? null : <span className="al">{r.allergen}</span>}
      {typeof save?.error !== 'string' ? null : (
        <PlanDeckNotSaved line={save.error} onRetry={save.retry} />
      )}
    </li>
  );
};
