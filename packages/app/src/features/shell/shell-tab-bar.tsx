'use client';

import { Link } from 'solito/link';
import { GlassSurface } from '@gymos/platform';
import { Text, YStack } from '@gymos/ui';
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
  <GlassSurface
    surface="tabBar"
    overlay={overlay}
    className="gymos-when-bar gymos-safe-bottom"
    role="navigation"
    aria-label="Primary"
    flexDirection="row"
    justifyContent="space-around"
    borderTopWidth={1}
    borderTopColor="borderSubtle"
    paddingHorizontal="2"
    paddingTop="1"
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
            minHeight={48}
            marginVertical="1"
            paddingHorizontal="3"
            borderRadius={999}
            backgroundColor={active ? 'actionWash' : 'transparent'}
          >
            <NavIcon href={href} size={22} color={tone} />
            <Text fontSize={12} lineHeight={16} fontWeight={active ? '600' : '500'} color={tone}>
              {label}
            </Text>
          </YStack>
        </Link>
      );
    })}
  </GlassSurface>
);
