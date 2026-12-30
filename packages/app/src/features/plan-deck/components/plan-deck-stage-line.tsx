'use client';

import type { ViewStyle } from 'react-native';
import { Text, View } from 'tamagui';
import { PLAN_STAGES } from '../use-plan-deck';

/**
 * The generating stage line (design 7.8, shared 9.56) in the head's place: a breathing dot and the step, which
 * rolls up as the next comes in from below.
 */
export const PlanDeckStageLine = ({ stage }: { stage: number }) => {
  const style: ViewStyle & { '--n': number } = { '--n': 0 };
  return (
    <View className="hd in" style={style}>
      <Text render="p" className="stage-l" role="status">
        <i className="dot" />
        <span className="roll">
          {stage === 0 ? null : (
            <span key={`o${stage}`} className="r-out" aria-hidden>
              {PLAN_STAGES[stage - 1]}
            </span>
          )}
          <span key={`i${stage}`} className={stage === 0 ? undefined : 'r-in'}>
            {PLAN_STAGES[stage]}
          </span>
        </span>
      </Text>
    </View>
  );
};
