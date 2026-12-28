'use client';

import { useState } from 'react';
import { View } from 'tamagui';
import { GdSegmented } from '../../../glass-deck/gd-segmented';
import { GuideScreen } from '../components/guide-screen/guide-screen';
import { useGuidePage } from '../use-guide-page';
import { MealsDayBar } from './components/meals-day-bar';
import { MEALS_GUIDE, mealsGuideSections } from './meals-guide-content';
import { MEAL_COUNTS, MEALS_DAY_NEW_PLAN } from './meals-guide-day';

const IDS = mealsGuideSections(MEALS_DAY_NEW_PLAN).map((s) => s.id);
const COUNTS = MEAL_COUNTS.map((n) => ({ id: String(n), label: `${n} meals` }));

export const MealsGuideScreen = () => {
  const page = useGuidePage(IDS);
  const [count, setCount] = useState(MEALS_DAY_NEW_PLAN);
  return (
    <GuideScreen
      page={page}
      info={MEALS_GUIDE}
      sections={mealsGuideSections(count)}
      hero={
        <>
          <span className="hl">A day with</span>
          <View className="ch">
            <GdSegmented
              variant="section"
              label="Meals a day"
              equal
              buttonPadX={4}
              buttonMinHeight={36}
              labelSize={13}
              items={COUNTS}
              value={String(count)}
              onChange={(id) => {
                const picked = MEAL_COUNTS.find((n) => String(n) === id);
                if (picked !== undefined) setCount(picked);
              }}
            />
          </View>
        </>
      }
      under={<MealsDayBar count={count} />}
    />
  );
};
