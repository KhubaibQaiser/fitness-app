'use client';

import { Text, View } from 'tamagui';
import { GdIcon } from '@gymos/ui';
import type { PlanDeckSnacksModel } from '../use-plan-deck-snacks';

export const PlanDeckSnackCard = ({
  card,
  onAgain,
}: {
  card: NonNullable<PlanDeckSnacksModel['card']>;
  onAgain: () => void;
}) => (
  <section className="meal sn-c arrive" aria-label="New snack">
    <View className="m-h in">
      <b>Snack</b>
    </View>
    <View className="well flat">
      {card.kind === 'making' ? (
        <View className="bz5">
          <p className="stage-l" tabIndex={-1}>
            <i className="dot" />
            <span>{`Building a snack: allowed foods, fitted to about ${card.about} kcal`}</span>
          </p>
          <View className="skel" aria-hidden>
            {['62%', '48%', '70%'].map((width) => (
              <i key={width} style={{ width, height: 20, marginTop: 8 }} />
            ))}
          </View>
        </View>
      ) : (
        <View className="fail5 arrive" role="alert">
          <GdIcon name="alert" use="kind" color="currentColor" />
          <View>
            <Text render="b">{card.title}</Text>
            <Text render="p">{card.line}</Text>
            <View className="acts">
              <button type="button" className="lnk" onClick={onAgain}>
                <GdIcon name="swap" use="wellHeading" color="currentColor" />
                Try again
              </button>
            </View>
          </View>
        </View>
      )}
    </View>
  </section>
);
