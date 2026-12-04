'use client';

import type { ClientScope } from '@gymos/contracts';
import { SegmentedControl, YStack } from '@gymos/ui';

const SCOPES = [
  { value: 'mine' as const, label: 'Mine' },
  { value: 'all' as const, label: 'All coaches' },
];

/** "Mine / All coaches" (O35, O152). Phones: two equal segments across the column. From 744 px it trails the title. */
export const TodayScopeSwitch = ({
  scope,
  onScope,
}: {
  scope: ClientScope;
  onScope: (next: ClientScope) => void;
}) => (
  <YStack width="100% tablet:auto desktop:auto">
    <SegmentedControl options={SCOPES} value={scope} onChange={onScope} ariaLabel="Clients shown" />
  </YStack>
);
