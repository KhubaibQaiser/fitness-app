'use client';

import { Link } from 'solito/link';
import { Avatar, Text, XStack, YStack } from '@gymos/ui';
import { NavIcon } from './nav-icon';
import { PRIMARY_NAV, type PrimaryNavHref } from './primary-nav';
import { useOrgName } from './use-org-name';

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
  // The coach's own gym, from `me`. Absent while `me` loads or fails: no line, and no placeholder.
  const orgName = useOrgName();
  const brand = (
    <Text fontWeight="700" fontSize={16} lineHeight="20px" color="fgPrimary">
      GymOS
    </Text>
  );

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
      // In px from the F6 mock's `.side`: the numeric space tokens aren't a 4 px scale.
      padding={12}
      gap={4}
    >
      {/* The mock's `.brandrow` and `.mark`. */}
      <XStack alignItems="center" gap={10} minHeight={52} paddingHorizontal={8} paddingBottom={8}>
        {/* A 32 px box with a 1 px ring outside it, the mock's box-shadow, so the ring takes no room and
            follows the radius in every browser. The radius is the mock's `--radiusSm`, which the kit has no
            token for yet; the "G" is the body role at the width the sidebar shows from, 14 on 20 px. Line
            heights carry their unit: a bare number is a multiplier on web (22 was 330 px). */}
        <YStack
          aria-hidden
          width={32}
          height={32}
          alignItems="center"
          justifyContent="center"
          borderRadius={6}
          backgroundColor="actionBg"
          boxShadow="0 0 0 1px var(--actionBorder)"
        >
          <Text fontWeight="700" fontSize={14} lineHeight="20px" color="actionFg">
            G
          </Text>
        </YStack>
        {orgName === undefined ? (
          brand
        ) : (
          // The mock's second line (`.brandrow span span`, `.brandrow small`): the caption role, 12 on 16 px.
          // 20 + 16 px sits inside the row's 44 px content box, so the row is 52 px with or without it.
          <YStack flex={1} minWidth={0}>
            {brand}
            <Text fontSize={12} lineHeight="16px" color="fgSecondary" numberOfLines={1}>
              {orgName}
            </Text>
          </YStack>
        )}
      </XStack>
      <YStack gap={4} flex={1}>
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
                gap={12}
                minHeight={44}
                paddingHorizontal={12}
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
      {/* The mock's `.side-foot`: a hairline above the account block. */}
      <YStack
        className="gymos-side-foot"
        paddingTop={8}
        borderTopWidth={1}
        borderTopColor="borderSubtle"
      >
        <Link
          href="/settings"
          className="gymos-nav-link"
          aria-current={accountActive ? 'page' : undefined}
        >
          <XStack
            flex={1}
            alignItems="center"
            gap={12}
            minHeight={56}
            paddingStart={8}
            paddingEnd={12}
            borderRadius="radiusControl"
            backgroundColor={
              accountActive ? 'actionWash hover:actionWash' : 'transparent hover:bgHover'
            }
          >
            {/* No icon here, so the selected cue beyond colour is a 2 px brand.text ring (O71). The mocks'
                `.sn.acct.on .av`: an outline 2 px off the avatar, which takes no room, so the avatar and
                the name keep the mock's x with or without it. */}
            <YStack
              borderRadius={999}
              {...(accountActive && {
                outlineWidth: 2,
                outlineStyle: 'solid',
                outlineColor: 'actionText',
                outlineOffset: 2,
              })}
            >
              <Avatar name={name} size={32} />
            </YStack>
            {/* The mocks' `.sn.acct b` and its second line: 600 on the body line (20 px), then the caption
                line (16 px). Line heights in px: a bare number is a multiplier on web. */}
            <YStack flex={1} minWidth={0}>
              <Text
                fontSize={14}
                lineHeight="20px"
                fontWeight="600"
                color={accountActive ? 'actionWashText' : 'fgPrimary'}
                numberOfLines={1}
              >
                {name}
              </Text>
              <Text
                fontSize={12}
                lineHeight="16px"
                // The mocks' `.sn` weight, which the caption inherits (600 from `.sn.on`); unset, web's base
                // rule draws 300.
                fontWeight={accountActive ? '600' : '500'}
                color={accountActive ? 'actionWashText' : 'fgSecondary'}
              >
                Account
              </Text>
            </YStack>
          </XStack>
        </Link>
      </YStack>
    </YStack>
  );
};
