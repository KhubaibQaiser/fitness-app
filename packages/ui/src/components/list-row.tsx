import type { ReactNode } from 'react';
import { Platform } from 'react-native';
import { YStack } from 'tamagui';
import { ChevronRight } from '../icons';
import { Icon } from './icon';
import { LINK_KEYS, pressKeys } from './key-press';
import { RowCaption } from './row-caption';
import { RowFrame } from './row-frame';
import { ROW_GROUP_CLASS, rowPress } from './row-styles';
import { RowTitle } from './row-title';

/**
 * A list row: title, an optional value or subtitle, and a trailing chevron that mirrors in right to left, on
 * every platform, Android included (the owner, 2026-11-30, replacing O66's Material rule). With `onPress` it is
 * a link named by its title and value ("Units, Metric · kg, cm").
 */
export const ListRow = ({
  title,
  subtitle,
  leading,
  trailing,
  onPress,
}: {
  title: string;
  subtitle?: string | null;
  leading?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
}) => (
  <RowFrame
    minHeight={56}
    paddingHorizontal={16}
    paddingVertical={8}
    pressable={onPress !== undefined}
    {...(onPress
      ? {
          role: 'link' as const,
          tabIndex: 0,
          onPress: rowPress(onPress),
          ...pressKeys(onPress, LINK_KEYS),
          className: ROW_GROUP_CLASS,
          'aria-label': subtitle ? `${title}, ${subtitle}` : title,
        }
      : {})}
  >
    {leading}
    <YStack flex={1} minWidth={0}>
      <RowTitle fontWeight="500">{title}</RowTitle>
      {subtitle ? <RowCaption>{subtitle}</RowCaption> : null}
    </YStack>
    {trailing}
    {onPress ? (
      <Icon
        icon={ChevronRight}
        // The kit sheet's and Today's `.ic`: 18 px.
        size={18}
        color={Platform.OS === 'ios' ? 'fgFaint' : 'fgSecondary'}
        mirrorInRtl
      />
    ) : null}
  </RowFrame>
);
