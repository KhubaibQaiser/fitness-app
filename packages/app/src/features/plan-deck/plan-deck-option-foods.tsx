'use client';

import { View } from 'tamagui';
import { GdIcon } from '@gymos/ui';
import { PlanDeckAddingRow } from './plan-deck-adding-row';
import { PlanDeckCount } from './plan-deck-count';
import { PlanDeckFoodRow } from './plan-deck-food-row';
import type { PlanDeckSheet } from './plan-deck-view';
import type { PlanDeckEditModel } from './use-plan-deck-edit';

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
      {edit.adding === null ? null : <PlanDeckAddingRow a={edit.adding} />}
    </ul>
    {s.rows.length === 0 ? null : (
      <View className="tot" aria-busy={edit.checking || undefined}>
        <span className={s.total.tone === 'off' ? 'ov' : undefined}>
          {s.total.tone === 'none' ? null : (
            <GdIcon
              name={s.total.tone === 'in' ? 'check' : 'alert'}
              use="mark"
              color="currentColor"
            />
          )}
          {s.total.text}
        </span>
        <b>
          <PlanDeckCount value={s.total.kcal} />
        </b>
      </View>
    )}
  </>
);
