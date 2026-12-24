'use client';

import { View } from 'tamagui';

export const PlanDeckBuilding = ({ letter, about }: { letter: string; about: string | null }) => (
  <View className="bz5" aria-busy>
    <p className="stage-l" tabIndex={-1}>
      <i className="dot" />
      <span>
        {`Building option ${letter}: allowed foods, fitted to ${about === null ? 'the meal' : `about ${about} kcal`}`}
      </span>
    </p>
    <View className="skel" aria-hidden>
      {['62%', '48%', '70%', '40%'].map((width) => (
        <i key={width} style={{ width, height: 20, marginTop: 8 }} />
      ))}
    </View>
  </View>
);
