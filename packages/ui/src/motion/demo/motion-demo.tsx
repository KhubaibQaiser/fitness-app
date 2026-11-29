'use client';

import Svg from 'react-native-svg';
import { ScrollView, Text, XStack, YStack } from 'tamagui';
import { OutlineButton } from '../../components/buttons';
import { Card } from '../../components/card';
import { GymosToast } from '../../components/gymos-toast';
import { Skeleton, SkeletonRegion } from '../../components/skeleton';
import { Body, Muted, Title } from '../../components/typography';
import { DrawPath } from '../draw-path';
import { FadeIn } from '../fade-in';
import { PressScale } from '../press-scale';
import { Reveal } from '../reveal';
import { RollingNumber } from '../rolling-number';
import { SkeletonCrossfade } from '../skeleton-crossfade';
import { StaggerItem } from '../stagger-item';
import { Stamp } from '../stamp';
import { highlight } from '../tokens';
import { useMotionDemo } from './use-motion-demo';

const CHECK = 'M6 17 L13 24 L28 8';
const WAVE = 'M2 30 C 30 2, 50 2, 78 30 S 126 58, 154 30 S 202 2, 230 30';
const ROWS = ['Aisha Khan', 'Bilal Raza', 'Sara Malik', 'Omar Sheikh', 'Hina Javed'];

/**
 * The F4 demo: every primitive on one screen, for the owner's recordings (normal, then reduced
 * motion). Not routed in the app; a local harness renders it.
 */
export const MotionDemo = () => {
  const demo = useMotionDemo();
  return (
    <YStack flex={1} backgroundColor="bgCanvas">
      {/* Always on screen: it shows the JS thread stopping during the JS-busy check. */}
      <XStack
        paddingHorizontal="4"
        paddingVertical="2"
        justifyContent="space-between"
        alignItems="center"
        borderBottomWidth={1}
        borderColor="borderSubtle"
      >
        <Title fontSize={20}>Motion primitives (F4)</Title>
        <Body>JS clock {(demo.jsTicks / 10).toFixed(1)} s</Body>
      </XStack>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 160, gap: 16 }}>
        <XStack gap="2" flexWrap="wrap">
          <OutlineButton onPress={demo.replayAll}>Replay entrances</OutlineButton>
          <OutlineButton onPress={demo.toggleVisible}>Toggle fade-in</OutlineButton>
        </XStack>

        <Card>
          <Muted>press-scale: 0.97 button, 0.98 card (ripple on Android)</Muted>
          <XStack gap="3" alignItems="center">
            <PressScale onPress={demo.bump} label="Press me">
              <YStack
                paddingHorizontal="4"
                minHeight={44}
                justifyContent="center"
                borderRadius={999}
                backgroundColor="actionBg"
              >
                <Text color="actionFg">Press me</Text>
              </YStack>
            </PressScale>
            <PressScale variant="card" onPress={demo.bump} label="Card">
              <YStack
                padding="4"
                borderRadius={16}
                borderWidth={1}
                borderColor="borderSubtle"
                backgroundColor="bgSurface"
              >
                <Body>Card</Body>
              </YStack>
            </PressScale>
          </XStack>
        </Card>

        <Card key={`list-${demo.replay}`}>
          <Muted>fade-in and stagger-item: 8 px rise, 30 ms × 5</Muted>
          <FadeIn visible={demo.visible}>
            <Body>FadeIn content</Body>
          </FadeIn>
          {ROWS.map((name, index) => (
            <StaggerItem key={name} index={index}>
              <YStack paddingVertical="2" borderBottomWidth={1} borderColor="borderSubtle">
                <Body>{name}</Body>
              </YStack>
            </StaggerItem>
          ))}
        </Card>

        <Card>
          <Muted>skeleton → content: crossfade, at least 300 ms of skeleton</Muted>
          <OutlineButton onPress={demo.load}>Load (1.2 s)</OutlineButton>
          <SkeletonCrossfade
            loading={demo.loading}
            skeleton={
              <SkeletonRegion label="Loading client" gap="2">
                <Skeleton width="100%" height={20} />
                <Skeleton width="60%" height={20} />
              </SkeletonRegion>
            }
          >
            <YStack gap="2">
              <Body>Aisha Khan · 84.5 kg</Body>
              <Muted>Check-in due Friday</Muted>
            </YStack>
          </SkeletonCrossfade>
        </Card>

        <Card>
          <Muted>rolling-number: per-digit roll; reduced motion swaps with the wash</Muted>
          <XStack gap="6" alignItems="flex-end">
            <RollingNumber value={demo.count} fontSize={32} fontWeight="700" color="fgPrimary" />
            <RollingNumber
              value={demo.kcal}
              duration="slow"
              format={(value) => `${value.toLocaleString('en-US')} kcal`}
              fontSize={20}
              color="fgSecondary"
            />
          </XStack>
          <XStack gap="2" flexWrap="wrap">
            <OutlineButton onPress={demo.bump}>+1</OutlineButton>
            <OutlineButton onPress={demo.interrupt}>Interrupt (+3, then +68)</OutlineButton>
            <OutlineButton onPress={demo.addKcal}>+135 kcal</OutlineButton>
          </XStack>
          <XStack gap="2" alignItems="center">
            <YStack width={24} height={24} borderRadius={4} backgroundColor={highlight.color} />
            <Muted>Proposed wash: {highlight.color} (not volt, not the brand)</Muted>
          </XStack>
        </Card>

        <Card key={`draw-${demo.replay}`}>
          <Muted>draw-path, reveal, stamp</Muted>
          <OutlineButton onPress={demo.replayAll}>Replay draw, reveal, stamp</OutlineButton>
          <XStack gap="4" alignItems="center">
            <Svg width={34} height={32} viewBox="0 0 34 32">
              <DrawPath d={CHECK} stroke={demo.stroke} strokeWidth={4} />
            </Svg>
            <Svg width={232} height={60} viewBox="0 0 232 60">
              <DrawPath d={WAVE} stroke={demo.stroke} strokeWidth={3} />
            </Svg>
          </XStack>
          <Reveal coverColor="cardBg">
            <YStack padding="3" borderRadius={12} backgroundColor="statusSuccessWash">
              <Text fontWeight="700" color="statusSuccessWashText">
                HOLD · keep the plan
              </Text>
              <Muted>Weight is on pace; adherence mostly.</Muted>
            </YStack>
          </Reveal>
          <Stamp>
            <YStack
              paddingHorizontal="3"
              paddingVertical="1"
              borderRadius={999}
              borderWidth={2}
              borderColor="statusSuccessBorder"
            >
              <Text fontWeight="700" color="statusSuccessText">
                Published v2
              </Text>
            </YStack>
          </Stamp>
        </Card>

        <Card>
          <Muted>JS-busy check: the draw keeps running while the JS clock (top) stops</Muted>
          <OutlineButton onPress={demo.blockJs}>Draw, then block JS for 1.5 s</OutlineButton>
          <Svg key={`busy-${demo.busyRun}`} width={232} height={60} viewBox="0 0 232 60">
            <DrawPath d={WAVE} stroke={demo.stroke} strokeWidth={3} />
          </Svg>
        </Card>

        <Card>
          <Muted>gymos-toast: bottom right on desktop, above the tab bar on a phone</Muted>
          <XStack gap="2" flexWrap="wrap">
            <OutlineButton onPress={() => demo.showToast('toast')}>Toast with Undo</OutlineButton>
            <OutlineButton onPress={() => demo.showToast('snackbar')}>
              Snackbar (Android shape)
            </OutlineButton>
          </XStack>
        </Card>
      </ScrollView>

      <YStack
        display="flex md:none"
        position="absolute"
        left={0}
        right={0}
        bottom={0}
        height={64}
        borderTopWidth={1}
        borderColor="borderSubtle"
        backgroundColor="bgSurface"
        alignItems="center"
        justifyContent="center"
      >
        <Muted>Tab bar (stand-in)</Muted>
      </YStack>
      <GymosToast
        show={demo.toast !== null}
        variant={demo.toast ?? 'toast'}
        bottomInset={76}
        onDismiss={demo.hideToast}
        action={{ label: 'Undo', onPress: demo.bump }}
      >
        Plan saved as a draft
      </GymosToast>
    </YStack>
  );
};
