import { Platform } from 'react-native';
import { Text, XStack, YStack } from 'tamagui';
import { Check } from '../icons';
import type { SegmentOption } from './segment-types';
import { TYPE_ROLE_STYLES } from './typography';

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
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
}) => (
  <YStack
    role="radiogroup"
    aria-label={ariaLabel}
    backgroundColor={ANDROID ? 'transparent' : 'bgSurface'}
    borderWidth={Platform.OS === 'web' ? 1 : 0}
    borderColor="borderSubtle"
    borderRadius={ANDROID ? 0 : 10}
    overflow="hidden"
  >
    {options.map((option, i) => {
      const selected = option.value === value;
      return (
        <XStack
          key={String(option.value)}
          role="radio"
          aria-checked={selected}
          tabIndex={0}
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
          <Text {...TYPE_ROLE_STYLES.label} color="fgPrimary" fontWeight={selected ? '600' : '500'}>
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
