'use client';

import { Pressable } from 'react-native';
import { Text, XStack, YStack } from 'tamagui';
import {
  floodlight,
  Home,
  MoreHorizontal,
  OpaquePill,
  Settings,
  ShieldAlert,
  Users,
  Utensils,
} from '@gymos/ui';
import type { BlurDemoState } from './blur-demo-state';
import { GlassSurface } from './blur-surface';

const TABS = [
  ['Today', Home],
  ['Clients', Users],
  ['Tools', Utensils],
  ['Account', Settings],
] as const;
const TAB = floodlight.componentTokens.tabBar;

/**
 * The chrome F6 builds, drawn here only as a sample: the top bar (or the hub's sticky header) and the
 * tab bar. Chrome carries `fg.primary` only. The selected tab sits on an opaque wash pill (O71).
 */
export const BlurDemoChrome = ({ demo }: { demo: BlurDemoState }) => (
  <>
    {/* The tab bar is phone chrome: from 744 px the shells (F6) have none. */}
    <GlassSurface
      surface="tabBar"
      overlay={demo.overlay}
      position="absolute"
      bottom={0}
      left={0}
      right={0}
      zIndex={1}
      display={demo.tabBar ? 'flex' : 'none'}
      paddingBottom={demo.insets.bottom + 6}
      paddingTop={6}
    >
      <XStack justifyContent="space-around" role="tablist">
        {TABS.map(([label, Icon]) => {
          const on = label === 'Clients';
          return (
            <YStack
              key={label}
              role="tab"
              aria-selected={on}
              minHeight={44}
              minWidth={64}
              paddingHorizontal="$3"
              paddingVertical="$1"
              gap="$0.5"
              alignItems="center"
              borderRadius={16}
              backgroundColor={on ? TAB.indicator : 'transparent'}
            >
              {/* Icons take the theme key without its `$`. */}
              <Icon size={20} color={(on ? TAB.itemSelected : TAB.item).slice(1)} />
              <Text
                color={on ? TAB.itemSelected : TAB.item}
                fontSize={12}
                fontWeight={on ? '600' : '500'}
              >
                {label}
              </Text>
            </YStack>
          );
        })}
      </XStack>
    </GlassSurface>
    <GlassSurface
      surface={demo.screen === 'list' ? 'topBar' : 'stickyHeader'}
      overlay={demo.overlay}
      position="absolute"
      top={0}
      left={0}
      right={0}
      zIndex={demo.screen === 'list' ? 1 : 4}
      paddingTop={demo.insets.top}
      paddingHorizontal="$2"
      minHeight={demo.insets.top + (demo.screen === 'list' ? 56 : 96)}
      justifyContent="center"
      gap="$1"
    >
      <XStack alignItems="center" gap="$2">
        <Text flex={1} color="$fgPrimary" fontSize={17} fontWeight="700" paddingStart="$2">
          {demo.screen === 'list' ? 'Clients' : 'Demo client 4'}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel="More" style={{ padding: 11 }}>
          <MoreHorizontal size={22} color="fgPrimary" />
        </Pressable>
      </XStack>
      {demo.screen === 'hub' ? (
        <OpaquePill marginStart="$2">
          <XStack
            backgroundColor="$statusDangerSolid"
            borderRadius={999}
            paddingHorizontal="$2"
            paddingVertical="$1"
            gap="$1"
            alignItems="center"
          >
            <ShieldAlert size={14} color="statusDangerOnSolid" />
            <Text color="$statusDangerOnSolid" fontSize={12} fontWeight="600">
              Severe allergy: peanuts
            </Text>
          </XStack>
        </OpaquePill>
      ) : null}
    </GlassSurface>
  </>
);
