'use client';

import { AlertBanner, Icon, WifiOff } from '@gymos/ui';

/** Offline over the cached queue (the mock's `.banner.info`, a status): when it was read, and Try again. */
export const TodayOfflineBanner = ({ asOf, retry }: { asOf: string; retry: () => void }) => (
  <AlertBanner
    tone="info"
    title="You're offline"
    icon={<Icon icon={WifiOff} size={18} color="statusInfoWashText" />}
    action={{ label: 'Try again', onPress: retry }}
    announce
  >
    {`Showing Today as of ${asOf}. It updates when you're back online.`}
  </AlertBanner>
);
