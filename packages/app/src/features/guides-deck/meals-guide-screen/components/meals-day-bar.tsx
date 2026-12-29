'use client';

import type { CSSProperties } from 'react';
import { View } from 'tamagui';
import { useRiseOnChange } from '../../use-rise-on-change';
import { mealsDay, type MealCount } from '../meals-guide-day';

export const MealsDayBar = ({ count }: { count: MealCount }) => {
  const day = mealsDay(count);
  const rise = useRiseOnChange(String(count));
  return (
    <View className="day">
      <View className="mbar" aria-hidden>
        {day.map(({ id, slot, share }) => {
          const style: CSSProperties & { '--share': number } = { '--share': share };
          return <i key={id} className={slot} style={style} />;
        })}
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
