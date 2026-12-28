'use client';

import { Text, View } from 'tamagui';
import type { GuideExampleLine } from '../../../guide-types';
import { useRiseOnChange } from '../../../use-rise-on-change';

export const GuideExample = ({
  title = 'For the example',
  line,
}: {
  title?: string | undefined;
  line: GuideExampleLine;
}) => {
  const rise = useRiseOnChange(line.before + line.result + line.after);
  return (
    <View className="wk">
      <Text render="h3" className="h3">
        {title}
      </Text>
      <p ref={rise}>
        {line.before}
        {line.result === '' ? null : <b>{line.result}</b>}
        {line.after}
      </p>
    </View>
  );
};
