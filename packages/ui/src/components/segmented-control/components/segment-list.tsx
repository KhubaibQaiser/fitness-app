import type { ReactNode } from 'react';
import { Platform, type LayoutChangeEvent } from 'react-native';
import { Text, XStack, YStack } from 'tamagui';
import { Check } from '../../../icons';
import { radioKeys } from '../../key-press';
import { TYPE_ROLE_STYLES } from '../../typography';
import type { SegmentOption } from '../segment-types';

const ANDROID = Platform.OS === 'android';

/**
 * The segmented control's list form (N7, O66): the same radios, one row each, with a 600 label on the
 * selected row. An inset list with a trailing check on iOS and web; leading Material radio buttons in 56 px
 * rows on Android.
 */
export const SegmentList = <T extends string | number>({
  options,
  value,
  onChange,
  ariaLabel,
  onLayout,
  children,
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  /** The control keeps measuring its width in the list form (N4). */
  onLayout?: (e: LayoutChangeEvent) => void;
  /** The control's hidden fit-check labels. */
  children?: ReactNode;
}) => {
  const checkedIndex = options.findIndex((option) => option.value === value);
  const checkAt = (index: number) => {
    const option = options[index];
    if (option) onChange(option.value);
  };
  return (
    <YStack
      role="radiogroup"
      aria-label={ariaLabel}
      onLayout={onLayout}
      backgroundColor={ANDROID ? 'transparent' : 'bgSurface'}
      borderWidth={Platform.OS === 'web' ? 1 : 0}
      borderColor="borderSubtle"
      borderRadius={ANDROID ? 0 : 10}
      overflow="hidden"
    >
      {children}
      {options.map((option, i) => {
        const selected = i === checkedIndex;
        return (
          <XStack
            key={String(option.value)}
            role="radio"
            aria-checked={selected}
            tabIndex={0}
            {...radioKeys(i, checkedIndex, options.length, checkAt)}
            minHeight={ANDROID ? 56 : 44}
            paddingHorizontal={16}
            paddingVertical={8}
            gap={16}
            alignItems="center"
            justifyContent={ANDROID ? 'flex-start' : 'space-between'}
            borderTopWidth={i === 0 || ANDROID ? 0 : 1}
            borderColor="borderSubtle"
            cursor="pointer"
            backgroundColor="transparent hover:bgHover press:bgHover"
            outlineWidth="focus-visible:2px"
            outlineColor="focus-visible:focusRing"
            outlineStyle="focus-visible:solid"
            outlineOffset="focus-visible:-2px"
            onPress={() => onChange(option.value)}
          >
            {ANDROID ? (
              <YStack
                aria-hidden
                width={20}
                height={20}
                borderRadius={10}
                borderWidth={2}
                borderColor={selected ? 'actionText' : 'fgSecondary'}
                alignItems="center"
                justifyContent="center"
              >
                {selected ? (
                  <YStack width={10} height={10} borderRadius={5} backgroundColor="actionText" />
                ) : null}
              </YStack>
            ) : null}
            <Text
              {...TYPE_ROLE_STYLES.label}
              color="fgPrimary"
              fontWeight={selected ? '600' : '500'}
            >
              {option.label}
            </Text>
            {!ANDROID && selected ? (
              <XStack aria-hidden>
                <Check size={16} color="actionText" />
              </XStack>
            ) : null}
          </XStack>
        );
      })}
    </YStack>
  );
};
