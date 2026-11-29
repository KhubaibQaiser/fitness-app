'use client';

import { ScrollView, Text, XStack, YStack } from 'tamagui';
import { Body, Card, Muted, OutlineButton, Title } from '@gymos/ui';
import type { BlurDemoState } from './blur-demo-state';

const HUES = [
  '$vizCategorical1',
  '$vizCategorical2',
  '$vizCategorical3',
  '$vizCategorical4',
  '$vizCategorical5',
  '$vizCategorical6',
  '$statusDangerSolid',
  '$accentAquaFill',
] as const;
const ROWS = Array.from({ length: 18 }, (_, i) => `Demo client ${i + 1}`);
const OVERLAYS = ['none', 'sheet', 'sideSheet', 'palette'] as const;

/** Busy, colourful content that scrolls under the glass, with the demo's controls on a solid card. */
export const BlurDemoBackdrop = ({ demo }: { demo: BlurDemoState }) => (
  <ScrollView
    contentContainerStyle={{
      paddingTop: demo.insets.top + 112,
      paddingBottom: demo.insets.bottom + 96,
      paddingHorizontal: 16,
      gap: 12,
    }}
  >
    <Card gap="$2">
      <Title fontSize={20}>Glass chrome (F3)</Title>
      <Muted>
        Screen: {demo.screen} · overlay: {demo.overlay} · Solid bars:{' '}
        {demo.solidBars ? 'on' : 'off'}
      </Muted>
      <XStack gap="$2" flexWrap="wrap">
        <OutlineButton onPress={() => demo.setScreen(demo.screen === 'list' ? 'hub' : 'list')}>
          {demo.screen === 'list' ? 'Show the client hub' : 'Show the client list'}
        </OutlineButton>
        {OVERLAYS.map((o) => (
          <OutlineButton key={o} onPress={() => demo.setOverlay(o)}>
            {o === 'none' ? 'No overlay' : o}
          </OutlineButton>
        ))}
        <OutlineButton onPress={demo.toggleSolidBars}>Toggle Solid bars</OutlineButton>
      </XStack>
    </Card>
    <XStack height={120} gap="$1" alignItems="flex-end">
      {HUES.map((hue, i) => (
        <YStack key={hue} flex={1} height={40 + ((i * 37) % 80)} backgroundColor={hue} />
      ))}
    </XStack>
    {ROWS.map((name, i) => (
      <XStack key={name} gap="$3" alignItems="center" paddingVertical="$2">
        <YStack width={36} height={36} borderRadius={18} backgroundColor={HUES[i % HUES.length]} />
        <YStack flex={1} gap="$1">
          <Body>{name}</Body>
          <YStack
            height={8}
            width={`${30 + ((i * 23) % 70)}%`}
            backgroundColor={HUES[(i + 3) % HUES.length]}
          />
        </YStack>
        <Text color="$fgSecondary">{(i * 7) % 30} d</Text>
      </XStack>
    ))}
  </ScrollView>
);
