'use client';

import { Link } from 'solito/link';
import { GlassSurface } from '@gymos/platform';
import { Text, XStack, YStack } from '@gymos/ui';
import type { GlassOverlay } from '@gymos/ui';
import { NavIcon } from './nav-icon';
import { PRIMARY_NAV, type PrimaryNavHref } from './primary-nav';

/**
 * The web bottom bar (F6 requirement 2): glass, four items, padded by the safe-area insets when
 * installed. The selected item sits on F3's opaque wash pill with a 600 label and a bolder icon.
 */
export const MobileTabBar = ({
  activeHref,
  overlay,
}: {
  activeHref: PrimaryNavHref | null;
  overlay: GlassOverlay;
}) => (
  // The CSS classes sit on wrappers: GlassSurface owns its own class name (F3).
  <YStack className="gymos-when-bar">
    <GlassSurface
      surface="tabBar"
      overlay={overlay}
      // Names the bar for view transitions, on the glass itself as the top bar's is (shell-styles.ts).
      data-tab-bar
      borderTopWidth={1}
      borderTopColor="borderSubtle"
    >
      {/* The mocks' `.bbar` and `.tab`: 64 px above the home indicator (8 + a 52 px tab + 4), 65 with the hairline. */}
      <XStack
        role="navigation"
        aria-label="Primary"
        justifyContent="space-around"
        paddingHorizontal={8}
        paddingTop={8}
        paddingBottom={4}
      >
        {PRIMARY_NAV.map(({ href, label }) => {
          const active = href === activeHref;
          const tone = active ? 'actionWashText' : 'fgPrimary';
          return (
            <Link
              key={href}
              href={href}
              className="gymos-nav-link"
              aria-current={active ? 'page' : undefined}
              style={{ flex: 1, justifyContent: 'center' }}
            >
              <YStack
                alignItems="center"
                justifyContent="center"
                gap={2}
                minWidth={72}
                minHeight={52}
                paddingVertical={4}
                paddingHorizontal={10}
                borderRadius={16}
                backgroundColor={active ? 'actionWash' : 'transparent'}
              >
                <NavIcon href={href} size={24} color={tone} />
                {/* The mock's 12 / 16: Text's own line height made the tab 58 px. */}
                <Text
                  fontSize={12}
                  lineHeight="16px"
                  fontWeight={active ? '600' : '500'}
                  color={tone}
                >
                  {label}
                </Text>
              </YStack>
            </Link>
          );
        })}
      </XStack>
      <YStack className="gymos-safe-bottom" />
    </GlassSurface>
  </YStack>
);
