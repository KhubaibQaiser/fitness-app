'use client';

import { View } from 'tamagui';
import { amountText } from '@gymos/core/units';
import { GdIcon } from '@gymos/ui';
import { stepped } from '../../plan-deck-amount';
import { AMOUNT_WAITS, NOT_CHECKED, SWAP_WAITS } from '../../plan-deck-save-words';
import { foodAmount, type PlanDeckSheetRow } from '../../plan-deck-view';
import type { PlanDeckEditModel } from '../../use-plan-deck-edit';
import { PlanDeckCount } from '../plan-deck-count';
import { PlanDeckNotSaved } from '../plan-deck-not-saved';
import { PlanDeckStepper } from '../plan-deck-stepper';

type FoodRowEdit = Pick<
  PlanDeckEditModel,
  | 'can'
  | 'isOut'
  | 'isUnchecked'
  | 'isFull'
  | 'step'
  | 'startSwap'
  | 'remove'
  | 'amountWaits'
  | 'swapWaits'
  | 'checkAgain'
>;

export const PlanDeckFoodRow = ({
  row: r,
  edit,
  only,
}: {
  row: PlanDeckSheetRow;
  edit: FoodRowEdit | null;
  only: boolean;
}) => {
  const canStep = edit?.can(r, 'step') !== false;
  const canSwap = edit?.can(r, 'swap') !== false;
  const isOut = edit?.isOut(r) === true;
  const isMost =
    edit !== null &&
    r.allergen === null &&
    r.amount !== null &&
    r.unit.max !== null &&
    stepped(r.amount, r.unit, 1) === null;
  return (
    <li>
      <b>{r.name}</b>
      <em aria-busy={isOut || undefined}>
        <PlanDeckCount value={edit?.isUnchecked(r) === true ? null : r.kcal} />
      </em>
      {edit === null ? (
        <span className="am">
          {foodAmount({ foodName: r.name, amount: r.amount, unit: r.unit })}
        </span>
      ) : (
        <View className="ctl">
          <PlanDeckStepper
            food={r.name}
            amount={r.amount}
            unit={r.unit}
            locked={!canStep}
            isFull={edit.isFull && !canStep}
            onStep={(direction) => edit.step(r, direction)}
          />
          <span className="tools">
            <button
              type="button"
              className="lnk"
              data-focus={`swap-${r.id}`}
              aria-label={`${r.allergen === null ? 'Swap' : 'Replace'} ${r.name}`}
              aria-disabled={!canSwap || undefined}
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
                aria-disabled={!edit.can(r, 'remove') || undefined}
                onClick={() => edit.remove(r)}
              >
                <GdIcon name="x" use="wellHeading" color="currentColor" />
              </button>
            )}
          </span>
        </View>
      )}
      {isMost && r.unit.max !== null ? (
        <span className="cap">{`Most for one meal: ${amountText(r.name, r.unit.max, r.unit)}.`}</span>
      ) : null}
      {edit?.amountWaits(r) === true ? <span className="cap">{AMOUNT_WAITS}</span> : null}
      {edit?.swapWaits(r) === true ? <span className="cap">{SWAP_WAITS}</span> : null}
      {r.allergen === null ? null : <span className="al">{r.allergen}</span>}
      {r.refused === undefined ? null : <span className="ref6">{r.refused}</span>}
      {edit?.isUnchecked(r) === true ? (
        <PlanDeckNotSaved line={NOT_CHECKED} onRetry={edit.checkAgain} />
      ) : null}
    </li>
  );
};
