'use client';

import { Avatar, ChevronRight, Icon, Text, XStack } from '@gymos/ui';
import type { PaletteOption as Option } from './palette-options';

/** One palette row: the selected one has F5's inset ring, and focus stays in the input. */
export const PaletteOption = ({
  domId,
  option,
  selected,
  onChoose,
}: {
  domId: string;
  option: Option;
  selected: boolean;
  onChoose: (option: Option) => void;
}) => (
  <XStack
    id={domId}
    role="option"
    aria-selected={selected}
    alignItems="center"
    gap="3"
    minHeight={48}
    paddingHorizontal="4"
    marginHorizontal="2"
    borderRadius="radiusControl"
    backgroundColor={selected ? 'bgHover' : 'transparent hover:bgHover'}
    outlineStyle={selected ? 'solid' : 'none'}
    outlineWidth={2}
    outlineOffset={-2}
    outlineColor="focusRing"
    cursor="pointer"
    onPress={() => onChoose(option)}
  >
    {option.client && option.kind === 'client' ? (
      <Avatar name={option.client.name} id={option.client.id} size={28} />
    ) : (
      <Icon icon={ChevronRight} size={18} color="fgSecondary" mirrorInRtl />
    )}
    <Text flex={1} fontSize={15} color="fgPrimary" numberOfLines={1}>
      {option.label}
    </Text>
  </XStack>
);
