'use client';

import { View } from 'tamagui';
import type { PlanDeckVersionMeal } from '../../../plan-deck-version';
import { PlanDeckNotSaved } from '../../plan-deck-not-saved';

export const PlanDeckVersionMeals = ({
  meals,
  error,
  onRetry,
}: {
  meals: readonly PlanDeckVersionMeal[] | null;
  error: string | null;
  onRetry: () => void;
}) => {
  if (error !== null) return <PlanDeckNotSaved line={error} onRetry={onRetry} />;
  if (meals === null)
    return (
      <View className="skel" aria-hidden>
        <i />
        <i />
        <i />
      </View>
    );
  return (
    <ul className="kv ate">
      {meals.map((m) => (
        <li key={m.key}>
          <span>{m.label}</span>
          <b>
            {m.lines.map((line) => (
              <span key={line}>{line}</span>
            ))}
          </b>
        </li>
      ))}
    </ul>
  );
};
