'use client';

import { Text, View } from 'tamagui';
import { GdIcon } from '@gymos/ui';
import { FULL_LINE, NOT_SAVED_YET } from '../../../plan-deck-save-words';
import type { PlanDeckSheet } from '../../../plan-deck-view';
import type { PlanDeckEditModel } from '../../../use-plan-deck-edit';
import { PlanDeckCount } from '../../plan-deck-count';
import { PlanDeckFoodRow } from '../../plan-deck-food-row/plan-deck-food-row';

export const PlanDeckOptionFoods = ({
  sheet: s,
  edit,
}: {
  sheet: PlanDeckSheet;
  edit: PlanDeckEditModel;
}) => (
  <>
    <ul className="it">
      {s.rows.map((r) => (
        <PlanDeckFoodRow
          key={r.id}
          row={r}
          edit={s.edit === null ? null : edit}
          only={s.rows.length < 2}
        />
      ))}
    </ul>
    {s.rows.length === 0 ? null : (
      <View className="tot" aria-busy={edit.checking || undefined}>
        <Text className={s.total.tone === 'off' ? 'ov' : ''}>
          {s.total.tone === 'none' ? null : (
            <GdIcon
              name={s.total.tone === 'in' ? 'check' : 'alert'}
              use="mark"
              color="currentColor"
            />
          )}
          {s.total.text}
        </Text>
        <b>
          <PlanDeckCount value={s.total.kcal} />
        </b>
      </View>
    )}
    {s.edit === null || edit.count === 0 ? null : (
      <p className="note6">{edit.isFull ? FULL_LINE : NOT_SAVED_YET}</p>
    )}
  </>
);
