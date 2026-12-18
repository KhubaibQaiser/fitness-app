'use client';

import { View } from 'tamagui';
import { PlanDeckOptionRow } from './plan-deck-option-row';
import type { PlanDeckMeal as Meal } from './plan-deck-view';

/** A meal (design 5.4): its title line with "about N kcal", then its options in one list well (side by side on desktop, O401). */
export const PlanDeckMeal = ({ m, onOpen }: { m: Meal; onOpen: (key: string) => void }) => (
  <section className="meal" aria-label={m.name}>
    <View className="m-h in">
      <b>{m.name}</b>
      {m.about === null ? null : <span>{m.about}</span>}
    </View>
    <View className="well flat">
      <ul className="ops" style={{ '--n': m.options.length } as never}>
        {m.options.map((o) => (
          <PlanDeckOptionRow key={o.key} o={o} onOpen={onOpen} />
        ))}
      </ul>
    </View>
  </section>
);
