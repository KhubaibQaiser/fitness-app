'use client';

import { View } from 'tamagui';
import { GdIcon } from '@gymos/ui';
import type { PlanDeckEditModel } from '../../../use-plan-deck-edit';
import { PlanDeckNotSaved } from '../../plan-deck-not-saved';

export const PlanDeckOptionLinks = ({ edit }: { edit: PlanDeckEditModel }) => {
  const building = edit.renew !== null && edit.renew.error === null;
  return (
    <>
      <View className="sh-links">
        <button
          type="button"
          className="lnk"
          data-focus="add"
          aria-disabled={edit.waits || edit.isFull || undefined}
          onClick={edit.startAdd}
        >
          <GdIcon name="plus" use="wellHeading" color="currentColor" />
          Add a food
        </button>
        <button
          type="button"
          className="lnk"
          data-focus="new"
          aria-busy={building}
          aria-disabled={edit.waits || undefined}
          onClick={edit.newMeal}
        >
          <GdIcon name="swap" use="wellHeading" color="currentColor" />
          {building ? 'Building a new meal…' : 'New meal for this option'}
        </button>
      </View>
      {typeof edit.renew?.error !== 'string' ? null : (
        <PlanDeckNotSaved line={edit.renew.error} onRetry={edit.newMeal} />
      )}
    </>
  );
};
