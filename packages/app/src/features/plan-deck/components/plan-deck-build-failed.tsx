'use client';

import { Text, View } from 'tamagui';
import { GdIcon } from '@gymos/ui';

export const PlanDeckBuildFailed = ({
  letter,
  line,
  unsure,
  onAgain,
  onSelf,
}: {
  letter: string;
  line: string;
  unsure: boolean;
  onAgain: () => void;
  onSelf: () => void;
}) => (
  <View className="fail5" role="alert">
    <GdIcon name="alert" use="kind" color="currentColor" />
    <View>
      <Text render="b">
        {unsure ? `Option ${letter} may not be added` : `Couldn't build option ${letter}`}
      </Text>
      <Text render="p">{line}</Text>
      <View className="acts">
        <button type="button" className="lnk" onClick={onAgain}>
          <GdIcon name="swap" use="wellHeading" color="currentColor" />
          {unsure ? 'Check again' : 'Try again'}
        </button>
        {unsure ? null : (
          <button type="button" className="lnk" onClick={onSelf}>
            <GdIcon name="edit" use="wellHeading" color="currentColor" />
            Build it yourself
          </button>
        )}
      </View>
    </View>
  </View>
);
