'use client';

import { Text, View } from 'tamagui';
import { GdRoll } from '@gymos/ui';
import type { BodyFatEstimateWords } from './body-fat-estimate';
import { BODY_FAT_ESTIMATE_STYLE_HREF, bodyFatEstimateWebCss } from './body-fat-estimate-web-css';

export const BodyFatEstimateRow = ({
  words,
  reduced,
}: {
  words: BodyFatEstimateWords | null;
  reduced: boolean;
}) =>
  words === null ? null : (
    <View className="bf-est">
      <style href={BODY_FAT_ESTIMATE_STYLE_HREF} precedence="default">
        {bodyFatEstimateWebCss()}
      </style>
      <View className="bf-l">
        <Text className="bf-t">Body fat, estimated</Text>
        <Text className="bf-s">{words.source}</Text>
      </View>
      <Text className={words.missing ? 'bf-v no' : 'bf-v'}>
        <GdRoll value={words.value} ready={!reduced} />
      </Text>
    </View>
  );
