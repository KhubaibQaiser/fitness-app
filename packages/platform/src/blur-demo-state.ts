'use client';

import { useState } from 'react';
import type { GlassOverlay } from '@gymos/ui';
import { setSolidBars, useSolidBars } from './reduce-transparency';
import { useSafeAreaInsets } from './safe-area';

export type DemoScreen = 'list' | 'hub';

export type BlurDemoInitial = {
  screen?: DemoScreen | undefined;
  overlay?: GlassOverlay | undefined;
  /** The tab bar is phone chrome; the harness turns it off for wide windows. */
  tabBar?: boolean | undefined;
};

/** State for the F3 glass demo. Not routed in the app; a local harness renders it. */
export const useBlurDemo = (initial: BlurDemoInitial = {}) => {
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
    tabBar: initial.tabBar ?? true,
    insets: useSafeAreaInsets(),
  };
};

export type BlurDemoState = ReturnType<typeof useBlurDemo>;
