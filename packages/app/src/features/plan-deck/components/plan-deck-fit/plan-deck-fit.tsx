'use client';

import { View } from 'tamagui';
import { GdIcon } from '@gymos/ui';
import type { PlanDeckEditModel } from '../../use-plan-deck-edit';
import { PlanDeckNotSaved } from '../plan-deck-not-saved';

export const PlanDeckFit = ({ kcal, edit }: { kcal: string; edit: PlanDeckEditModel }) => {
  const error = edit.fitting?.error ?? null;
  return (
    <>
      <View className="fit5">
        <button
          type="button"
          className="lnk"
          data-focus="fit"
          aria-busy={edit.fitting !== null && error === null}
          aria-disabled={edit.waits || undefined}
          onClick={edit.fit}
        >
          <GdIcon name="swap" use="wellHeading" color="currentColor" />
          {`Fit the amounts to about ${kcal} kcal`}
        </button>
      </View>
      {error === null ? null : <PlanDeckNotSaved line={error} onRetry={edit.fit} />}
    </>
  );
};
