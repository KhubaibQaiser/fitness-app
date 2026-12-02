'use client';

import { Link } from 'solito/link';
import { Avatar, Text, XStack, YStack } from '@gymos/ui';
import { NavIcon } from './nav-icon';
import { PRIMARY_NAV, type PrimaryNavHref } from './primary-nav';

/**
 * The desktop and tablet-landscape sidebar (F6 requirement 1, O71): 248 px of solid `bg.surface`, never
 * glass; Today, Clients and Tools, and Account in the footer as one link with the coach's avatar.
 */
export const SideNav = ({
  activeHref,
  name,
}: {
  activeHref: PrimaryNavHref | null;
  name: string;
}) => {
  const accountActive = activeHref === '/settings';

  return (
    <YStack
      className="gymos-when-sidebar"
      role="navigation"
      aria-label="Primary"
      width={248}
      flexShrink={0}
      backgroundColor="bgSurface"
      borderInlineEndWidth={1}
      borderInlineEndStyle="solid"
      borderInlineEndColor="borderSubtle"
      paddingVertical="4"
      paddingHorizontal="3"
      gap="4"
    >
      <Text
        fontFamily="heading"
        fontWeight="800"
        fontSize={18}
        color="fgPrimary"
        paddingHorizontal="3"
      >
        GymOS
      </Text>
      <YStack gap="1" flex={1}>
        {PRIMARY_NAV.filter(({ href }) => href !== '/settings').map(({ href, label }) => {
          const active = href === activeHref;
          return (
            <Link
              key={href}
              href={href}
              className="gymos-nav-link"
              aria-current={active ? 'page' : undefined}
            >
              <XStack
                flex={1}
                alignItems="center"
                gap="3"
                minHeight={44}
                paddingHorizontal="3"
                borderRadius="radiusControl"
                backgroundColor={
                  active ? 'actionWash hover:actionWash' : 'transparent hover:bgHover'
                }
              >
                <NavIcon href={href} size={20} color={active ? 'actionWashText' : 'fgSecondary'} />
                <Text
                  fontSize={14}
                  fontWeight={active ? '600' : '500'}
                  color={active ? 'actionWashText' : 'fgPrimary'}
                >
                  {label}
                </Text>
              </XStack>
            </Link>
          );
        })}
      </YStack>
      <Link
        href="/settings"
        className="gymos-nav-link"
        aria-current={accountActive ? 'page' : undefined}
      >
        <XStack
          flex={1}
          alignItems="center"
          gap="3"
          minHeight={52}
          paddingHorizontal="2"
          borderRadius="radiusControl"
          backgroundColor={
            accountActive ? 'actionWash hover:actionWash' : 'transparent hover:bgHover'
          }
        >
          {/* No icon here, so the selected cue beyond colour is a 2 px brand.text ring (O71). */}
          <YStack
            borderRadius={999}
            borderWidth={2}
            borderColor={accountActive ? 'actionText' : 'transparent'}
            padding={1}
          >
            <Avatar name={name} size={32} />
          </YStack>
          <YStack flex={1} minWidth={0}>
            <Text
              fontSize={14}
              fontWeight={accountActive ? '600' : '500'}
              color={accountActive ? 'actionWashText' : 'fgPrimary'}
              numberOfLines={1}
            >
              {name}
            </Text>
            <Text fontSize={12} color={accountActive ? 'actionWashText' : 'fgSecondary'}>
              Account
            </Text>
          </YStack>
        </XStack>
      </Link>
    </YStack>
  );
};
