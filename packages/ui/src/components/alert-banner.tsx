'use client';

import type { ReactNode } from 'react';
import { Text, XStack, YStack } from 'tamagui';
import { AlertTriangle, Check, Info, type GymosIcon } from '../icons';
import { TYPE_ROLE_STYLES } from './typography';

export type AlertBannerTone = 'danger' | 'warning' | 'success' | 'info';

// O66: the wash, a 1px status border on every side and no rail; title and icon in the wash text (F1c tones).
const TONE: Record<AlertBannerTone, { bg: string; border: string; fg: string; glyph: GymosIcon }> =
  {
    danger: {
      bg: 'statusDangerWash',
      border: 'statusDangerBorder',
      fg: 'statusDangerWashText',
      glyph: AlertTriangle,
    },
    warning: {
      bg: 'warningMuted',
      border: 'statusWarningBorder',
      fg: 'statusWarningWashText',
      glyph: AlertTriangle,
    },
    success: {
      bg: 'successMuted',
      border: 'statusSuccessBorder',
      fg: 'statusSuccessWashText',
      glyph: Check,
    },
    info: {
      bg: 'statusInfoWash',
      border: 'statusInfoBorder',
      fg: 'statusInfoWashText',
      glyph: Info,
    },
  };

/**
 * A banner: title and icon in the wash text, body and action in `fg.primary`. It has no role of its own;
 * `announce` makes it a status for a banner that appears after an action.
 */
export const AlertBanner = ({
  tone,
  title,
  children,
  icon,
  action,
  announce = false,
}: {
  tone: AlertBannerTone;
  title?: string;
  children?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  announce?: boolean;
}) => {
  const t = TONE[tone];
  const Glyph = t.glyph;
  return (
    <XStack
      {...(announce ? { role: 'status' as const } : {})}
      backgroundColor={t.bg}
      borderWidth={1}
      borderColor={t.border}
      borderRadius={10}
      paddingHorizontal={16}
      paddingVertical={12}
      gap={12}
      alignItems="flex-start"
      flexWrap="wrap"
      width="100%"
    >
      <XStack aria-hidden marginTop={1}>
        {icon ?? <Glyph size={18} color={t.fg} />}
      </XStack>
      <YStack flex={1} gap="1" minWidth={0}>
        {title ? (
          <Text {...TYPE_ROLE_STYLES.label} fontWeight="600" color={t.fg}>
            {title}
          </Text>
        ) : null}
        {typeof children === 'string' ? (
          <Text {...TYPE_ROLE_STYLES.body} color="fgPrimary">
            {children}
          </Text>
        ) : (
          children
        )}
      </YStack>
      {action ? <XStack alignSelf="center">{action}</XStack> : null}
    </XStack>
  );
};
