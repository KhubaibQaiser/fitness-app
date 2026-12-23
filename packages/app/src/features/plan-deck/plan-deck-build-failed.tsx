'use client';

import { View } from 'tamagui';
import { GdIcon } from '@gymos/ui';

export const PlanDeckBuildFailed = ({
  letter,
  line,
  onAgain,
  onSelf,
}: {
  letter: string;
  line: string;
  onAgain: () => void;
  onSelf: () => void;
}) => (
  <View className="fail5" role="alert">
    <GdIcon name="alert" use="kind" color="currentColor" />
    <View>
      <b>{`Couldn't build option ${letter}`}</b>
      <p>{line}</p>
      <View className="acts">
        <button type="button" className="lnk" onClick={onAgain}>
          <GdIcon name="swap" use="wellHeading" color="currentColor" />
          Try again
        </button>
        <button type="button" className="lnk" onClick={onSelf}>
          <GdIcon name="edit" use="wellHeading" color="currentColor" />
          Build it yourself
        </button>
      </View>
    </View>
  </View>
);
