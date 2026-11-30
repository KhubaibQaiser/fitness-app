'use client';

import { YStack } from 'tamagui';
import { BlurDemoBackdrop } from './blur-demo-backdrop';
import { BlurDemoChrome } from './blur-demo-chrome';
import { BlurDemoOverlay } from './blur-demo-overlay';
import { useBlurDemo, type BlurDemoInitial } from './blur-demo-state';
import { GlassProvider } from './blur-provider';
import { GlassTarget } from './blur-target';

/**
 * The F3 demo: the glass primitives over busy content, for the PR's screenshots. Not routed in the app;
 * a local harness that isn't committed renders it. The chrome and sheets here are samples; F6 builds
 * the real shells. `GlassProvider` wraps the content and the chrome, which sit side by side.
 */
export const BlurDemo = ({ initial }: { initial?: BlurDemoInitial }) => {
  const demo = useBlurDemo(initial);
  return (
    <GlassProvider>
      <YStack flex={1} backgroundColor="$bgCanvas">
        <GlassTarget>
          <BlurDemoBackdrop demo={demo} />
        </GlassTarget>
        <BlurDemoChrome demo={demo} />
        <BlurDemoOverlay demo={demo} />
      </YStack>
    </GlassProvider>
  );
};
