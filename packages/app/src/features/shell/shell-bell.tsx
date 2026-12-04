'use client';

import { Link } from 'solito/link';
import { Bell, Icon, Text, XStack, YStack } from '@gymos/ui';

/**
 * The bell (F6 requirement 1): opens the inbox; the count is a neutral pill in the inverse colours,
 * never red, because red stays for safety (O71). From 744 px it is on every page; on phones only on Today.
 */
export const ShellBell = ({
  onToday,
  badge,
  label,
}: {
  onToday: boolean;
  badge: string | null;
  label: string;
}) => (
  <Link
    href="/notifications"
    className={`gymos-nav-link${onToday ? '' : ' gymos-from-tablet'}`}
    aria-label={label}
  >
    <XStack width={44} height={44} alignItems="center" justifyContent="center" borderRadius={999}>
      <Icon icon={Bell} size={22} color="fgPrimary" />
      {badge ? (
        <YStack
          position="absolute"
          top={4}
          end={2}
          minWidth={18}
          height={18}
          paddingHorizontal={4}
          borderRadius={999}
          backgroundColor="bgInverse"
          alignItems="center"
          justifyContent="center"
          aria-hidden
        >
          {/* The mocks' `.cnt`: 600 at 12 on 16 px. */}
          <Text color="fgInverse" fontSize={12} fontWeight="600" lineHeight="16px">
            {badge}
          </Text>
        </YStack>
      ) : null}
    </XStack>
  </Link>
);
