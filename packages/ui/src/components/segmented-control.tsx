'use client';

import { startTransition } from 'react';
import { Text, XStack, YStack } from 'tamagui';

// The kit's segmented control lives in its own file (O66); Tabs stays here.
export { SegmentedControl } from './segments';
export type { SegmentOption } from './segment-types';

export type TabItem = {
  id: string;
  label: string;
};

export const Tabs = ({
  items,
  value,
  onChange,
  ariaLabel,
}: {
  items: TabItem[];
  value: string;
  onChange: (id: string) => void;
  ariaLabel: string;
}) => (
  <XStack
    role="tablist"
    aria-label={ariaLabel}
    gap="1"
    borderBottomWidth={1}
    borderBottomColor="border-color"
    width="100%"
  >
    {items.map((item) => {
      const selected = item.id === value;
      return (
        <YStack
          key={item.id}
          role="tab"
          aria-selected={selected}
          flex={1}
          minHeight={48}
          alignItems="center"
          justifyContent="center"
          borderBottomWidth={2}
          borderBottomColor={selected ? 'actionBorder' : 'transparent'}
          marginBottom={-1}
          cursor="pointer"
          opacity="hover:0.88 press:0.88"
          outlineWidth="focus-visible:2px"
          outlineColor="focus-visible:focusRing"
          outlineStyle="focus-visible:solid"
          onPress={() => {
            startTransition(() => onChange(item.id));
          }}
          tabIndex={0}
        >
          <Text
            fontFamily="heading"
            fontWeight={selected ? '800' : '500'}
            fontSize={14}
            color={selected ? 'color' : 'textMuted'}
          >
            {item.label}
          </Text>
        </YStack>
      );
    })}
  </XStack>
);
