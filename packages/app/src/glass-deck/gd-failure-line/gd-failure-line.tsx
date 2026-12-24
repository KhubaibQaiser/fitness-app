'use client';

import { View } from 'tamagui';
import { GD_FAILED, GD_UNSURE, GdStatusDisc } from '@gymos/ui';
import { gdWebStyle } from '../gd-web-style';
import { GD_FAILURE_LINE } from './gd-failure-line-style';
import type { GdFailure } from './gd-failure-line-types';

export const GdFailureLine = ({
  id,
  failure,
  place,
}: {
  id: string;
  failure: GdFailure;
  place: 'dialog' | 'sheet';
}) => {
  const { line, discTop } = GD_FAILURE_LINE[place];
  return (
    <View id={id} role="alert" style={gdWebStyle(line)}>
      <GdStatusDisc
        mark={failure.isUnsure ? GD_UNSURE : GD_FAILED}
        size={28}
        use="toast"
        margins={{ marginTop: discTop }}
      />
      <span>{failure.words}</span>
    </View>
  );
};
