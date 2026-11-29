'use client';

import { useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { TABLET_RANGE_MIN_PX, type GlassOverlay } from '@gymos/ui';
import { setSolidBars, useSolidBars } from './reduce-transparency';
import { useSafeAreaInsets } from './safe-area';

export type DemoScreen = 'list' | 'hub';

/** State for the F3 glass demo. Not routed in the app; a local harness renders it. */
export const useBlurDemo = (
  initial: { screen?: DemoScreen | undefined; overlay?: GlassOverlay | undefined } = {},
) => {
  const [screen, setScreen] = useState<DemoScreen>(initial.screen ?? 'list');
  const [overlay, setOverlay] = useState<GlassOverlay>(initial.overlay ?? 'none');
  const solidBars = useSolidBars();
  return {
    screen,
    setScreen,
    overlay,
    setOverlay,
    solidBars,
    toggleSolidBars: () => setSolidBars(!solidBars),
    insets: useSafeAreaInsets(),
    // The tab bar is phone chrome; from 744 px the shells (F6) have none.
    phone: useWindowDimensions().width < TABLET_RANGE_MIN_PX,
  };
};

export type BlurDemoState = ReturnType<typeof useBlurDemo>;
