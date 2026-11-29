'use client';

import { YStack } from 'tamagui';
import type { GlassOverlay } from '@gymos/ui';
import { BlurDemoBackdrop } from './blur-demo-backdrop';
import { BlurDemoChrome } from './blur-demo-chrome';
import { BlurDemoOverlay } from './blur-demo-overlay';
import { useBlurDemo, type DemoScreen } from './blur-demo-state';
import { GlassTarget } from './blur-target';

type Props = { initialScreen?: DemoScreen; initialOverlay?: GlassOverlay };

/**
 * The F3 demo: the glass primitives over busy content, for the PR's screenshots. Not routed in the app;
 * a local harness that isn't committed renders it. The chrome and sheets here are samples; F6 builds
 * the real shells.
 */
export const BlurDemo = ({ initialScreen, initialOverlay }: Props) => {
  const demo = useBlurDemo({ screen: initialScreen, overlay: initialOverlay });
  return (
    <YStack flex={1} backgroundColor="$bgCanvas">
      <GlassTarget>
        <BlurDemoBackdrop demo={demo} />
      </GlassTarget>
      <BlurDemoChrome demo={demo} />
      <BlurDemoOverlay demo={demo} />
    </YStack>
  );
};
