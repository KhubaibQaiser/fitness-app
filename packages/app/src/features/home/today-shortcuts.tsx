'use client';

import { Text, TYPE_ROLE_STYLES, XStack } from '@gymos/ui';

const GROUPS: readonly { keys: readonly string[]; does: string }[] = [
  { keys: ['J', 'K'], does: 'Move' },
  { keys: ['Enter'], does: 'Open' },
  { keys: ['C'], does: 'Start check‑in' },
];

// The mock's `.kbd`: a 22 px keycap with the control border.
const keycap = (key: string) => (
  <XStack
    key={key}
    minWidth={22}
    height={22}
    paddingHorizontal={6}
    alignItems="center"
    justifyContent="center"
    borderWidth={1}
    borderColor="borderControl"
    borderRadius={4}
    backgroundColor="bgSurface"
  >
    <Text {...TYPE_ROLE_STYLES.caption} fontWeight="600" color="fgSecondary">
      {key}
    </Text>
  </XStack>
);

/** The quiet keyboard hint under the rail (spec layout 6; the mock's `.shortcuts`). */
export const TodayShortcuts = () => (
  <XStack flexWrap="wrap" alignItems="center" columnGap={8} rowGap={6} paddingHorizontal={4}>
    {/* The mock's first `.sg`: the label takes the same 8 px after it as a key group. */}
    <XStack alignItems="center" gap={4} marginEnd={8}>
      <Text {...TYPE_ROLE_STYLES.caption} color="fgSecondary">
        In the list:
      </Text>
    </XStack>
    {GROUPS.map((group) => (
      // The mock's `.sg`: 4 px inside a group, and 8 after it on top of the row's 8.
      <XStack key={group.does} alignItems="center" gap={4} marginEnd={8}>
        {group.keys.map(keycap)}
        <Text {...TYPE_ROLE_STYLES.caption} color="fgSecondary">
          {group.does}
        </Text>
      </XStack>
    ))}
  </XStack>
);
