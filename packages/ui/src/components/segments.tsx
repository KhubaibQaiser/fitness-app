'use client';

import { startTransition } from 'react';
import { Text, XStack } from 'tamagui';
import { Check } from '../icons';
import { SegmentList } from './segment-list';
import type { SegmentOption } from './segment-types';
import { TYPE_ROLE_STYLES } from './typography';
import { useSegmentFit } from './use-segment-fit';

const LABEL = { ...TYPE_ROLE_STYLES.label, numberOfLines: 1 } as const;

/**
 * The segmented control: a radio group. The selected segment sits raised on `bg.raised` with a ring, the light
 * card shadow, a check and a 600 label (N11, O52, O66); hover changes only the label colour. Segments size to
 * their labels, and the control becomes its list when the labels don't fit (measured) or, on native, at four
 * or five options (N7).
 */
export const SegmentedControl = <T extends string | number>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
}) => {
  const fit = useSegmentFit(options.length);
  const choose = (next: T) => startTransition(() => onChange(next));
  if (fit.asList)
    return <SegmentList options={options} value={value} onChange={choose} ariaLabel={ariaLabel} />;
  return (
    <XStack
      role="radiogroup"
      aria-label={ariaLabel}
      onLayout={fit.onTrackLayout}
      backgroundColor="bgSunken"
      borderRadius={12}
      padding={2}
      minWidth={0}
    >
      {/* The labels at their 600 weight, off screen, for the fit check. */}
      <XStack
        aria-hidden
        position="absolute"
        opacity={0}
        pointerEvents="none"
        top={0}
        insetInlineStart={0}
      >
        {options.map((option, i) => (
          <Text
            key={String(option.value)}
            {...LABEL}
            fontWeight="600"
            onLayout={fit.onLabelLayout(i)}
          >
            {option.label}
          </Text>
        ))}
      </XStack>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <XStack
            key={String(option.value)}
            role="radio"
            aria-checked={selected}
            tabIndex={0}
            flexGrow={1}
            flexShrink={1}
            flexBasis="auto"
            minWidth={0}
            minHeight={44}
            paddingHorizontal={12}
            gap={4}
            alignItems="center"
            justifyContent="center"
            borderRadius={10}
            borderWidth={1}
            borderColor={selected ? 'borderSubtle' : 'transparent'}
            backgroundColor={selected ? 'bgRaised' : 'transparent'}
            {...(selected
              ? {
                  shadowColor: 'rgba(22,26,32,0.06)',
                  shadowOffset: { width: 0, height: 1 },
                  shadowRadius: 2,
                }
              : {})}
            cursor="pointer"
            outlineWidth="focus-visible:2px"
            outlineColor="focus-visible:focusRing"
            outlineStyle="focus-visible:solid"
            outlineOffset="focus-visible:2px"
            onPress={() => choose(option.value)}
          >
            {selected ? (
              <XStack aria-hidden>
                <Check size={16} color="actionText" />
              </XStack>
            ) : null}
            <Text
              {...LABEL}
              fontWeight={selected ? '600' : '500'}
              color={selected ? 'fgPrimary' : 'fgSecondary hover:fgPrimary'}
            >
              {option.label}
            </Text>
          </XStack>
        );
      })}
    </XStack>
  );
};
