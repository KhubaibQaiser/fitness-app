'use client';

import { View } from 'tamagui';
import { GdIcon } from '@gymos/ui';

export const TargetsPacesFailed = ({ onRetry }: { onRetry: () => void }) => (
  <View role="alert" className="bn">
    <GdIcon name="alert" use="kind" color="currentColor" />
    <span>
      <b>Can’t load this workspace’s paces</b>
      The paces are not shown until they load.{' '}
      <button type="button" className="tb" onClick={onRetry}>
        Try again
      </button>
    </span>
  </View>
);
