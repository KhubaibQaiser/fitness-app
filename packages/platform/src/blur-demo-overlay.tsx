'use client';

import { StyleSheet } from 'react-native';
import { Text, YStack } from 'tamagui';
import { GlassLink, Input } from '@gymos/ui';
import type { BlurDemoState } from './blur-demo-state';
import { GlassSurface } from './blur-surface';

/**
 * The overlays the budget rules cover: a bottom sheet over a plain scrim, the web side sheet (480 px, no
 * scrim) and the command palette over its glass scrim. Sheet glass may carry secondary text, an input
 * (placeholder inside its opaque `bg.field`) and a link in `fg.primary` with an underline (O52).
 */
export const BlurDemoOverlay = ({ demo }: { demo: BlurDemoState }) => {
  if (demo.overlay === 'none') return null;
  if (demo.overlay === 'palette')
    return (
      <>
        <GlassSurface
          surface="paletteScrim"
          overlay="palette"
          style={StyleSheet.absoluteFill}
          zIndex={5}
        />
        <YStack
          position="absolute"
          top={demo.insets.top + 72}
          alignSelf="center"
          width="90%"
          maxWidth={520}
          zIndex={6}
          padding="$3"
          gap="$2"
          borderRadius={14}
          borderWidth={1}
          borderColor="$borderSubtle"
          backgroundColor="$bgRaised"
        >
          <Input
            placeholder="Jump to a client or tool"
            aria-label="Search"
            backgroundColor="$bgField"
            borderColor="$borderControlStrong"
          />
          <Text color="$fgPrimary">Demo client 14</Text>
          <Text color="$fgPrimary">Macro calculator</Text>
        </YStack>
      </>
    );
  const side = demo.overlay === 'sideSheet';
  return (
    <>
      {side ? null : <YStack style={StyleSheet.absoluteFill} backgroundColor="$scrim" zIndex={2} />}
      <GlassSurface
        surface="sheet"
        overlay={demo.overlay}
        position="absolute"
        zIndex={3}
        gap="$3"
        padding="$4"
        paddingBottom={demo.insets.bottom + 20}
        {...(side
          ? {
              // Below the top bar, which stays glass above it (O52; the sheet's inset: 58px 0 0 auto).
              top: demo.insets.top + 56,
              bottom: 0,
              right: 0,
              width: 480,
              maxWidth: '100%',
              borderTopLeftRadius: 22,
            }
          : { bottom: 0, left: 0, right: 0, borderTopLeftRadius: 22, borderTopRightRadius: 22 })}
      >
        <Text color="$fgPrimary" fontSize={20} fontWeight="700">
          Log weight
        </Text>
        <Text color="$fgSecondary">Last weighed 3 days ago, 82.4 kg</Text>
        <Input
          placeholder="Weight in kg"
          backgroundColor="$bgField"
          borderColor="$borderControlStrong"
          aria-label="Weight in kg"
        />
        <GlassLink>See the weight history</GlassLink>
      </GlassSurface>
    </>
  );
};
