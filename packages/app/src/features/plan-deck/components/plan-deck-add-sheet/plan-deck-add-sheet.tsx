'use client';

import { useRef } from 'react';
import { View } from 'tamagui';
import { GdSheet } from '../../../../glass-deck/gd-sheet/gd-sheet';
import type { PlanDeckOptionsModel } from '../../use-plan-deck-options';
import { PlanDeckAddChoice } from './components/plan-deck-add-choice';

export const PlanDeckAddSheet = ({ c }: { c: PlanDeckOptionsModel['choice'] }) => {
  const first = useRef<HTMLButtonElement | null>(null);
  if (!c.meal?.add) return null;
  return (
    <GdSheet
      open={c.open}
      onClose={c.close}
      title={`Add option ${c.meal.add.letter} to ${c.meal.name}`}
      hint={c.meal.add.hint}
      initialFocus={first}
      pinnedFoot
    >
      <View className="gd-pls">
        <View className="sh-b">
          <ul className="pick5">
            <PlanDeckAddChoice
              icon="swap"
              title="Let the planner build it"
              line={`A new mix of allowed foods, fitted to the meal. Takes a few seconds.${c.savedFirst === null ? '' : ` ${c.savedFirst}`}`}
              buttonRef={first}
              onPress={c.plan}
            />
            <PlanDeckAddChoice
              icon="edit"
              title="Build it yourself"
              line="Search foods and set the amounts. The planner works out the energy and checks the range."
              isHeld={c.isFull}
              onPress={c.self}
            />
          </ul>
        </View>
        <View className="row2">
          <button type="button" className="act quiet" onClick={c.close}>
            Cancel
          </button>
        </View>
      </View>
    </GdSheet>
  );
};
