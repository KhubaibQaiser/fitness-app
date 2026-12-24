'use client';

import { View } from 'tamagui';
import { mealsDay, type MealCount } from './meals-guide-day';
import { useRiseOnChange } from './use-rise-on-change';

export const MealsDayBar = ({ count }: { count: MealCount }) => {
  const day = mealsDay(count);
  const rise = useRiseOnChange(String(count));
  return (
    <View className="day">
      <View className="mbar" aria-hidden>
        {day.map(({ id, slot, share }) => (
          <i key={id} className={slot} style={{ flexGrow: share }} />
        ))}
      </View>
      <p ref={rise} className="key">
        {day.map(({ id, slot, name, share }) => (
          <span key={id}>
            <i className={slot} aria-hidden="true" />
            {name} <b>{share}%</b>
          </span>
        ))}
      </p>
    </View>
  );
};
