'use client';

import type { ReactNode } from 'react';
import { isWeb, Text, XStack, YStack } from 'tamagui';
import { AlertTriangle, Check, Info, type GymosIcon } from '../icons';
import { LINK_KEYS, pressKeys } from './key-press';
import { TYPE_ROLE_STYLES } from './typography';

const GLYPH = 18;
const GAP = 12;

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
 * The action is a text link (the kit sheet's and Today's `.b-act`): label role at 600, underlined, a 44 px
 * target. It trails the text, centred, from 744 px; on phones it sits under the text, in the text's column.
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
  action?: { label: string; onPress: () => void };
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
      columnGap={GAP}
      rowGap={0}
      alignItems="flex-start"
      flexWrap="wrap"
      width="100%"
    >
      <XStack aria-hidden width={GLYPH} marginTop={1}>
        {icon ?? <Glyph size={GLYPH} color={t.fg} />}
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
      {action ? (
        // Phones: a line of its own, indented past the icon to the text's column (the mock's grid column 2).
        <XStack
          width="100% tablet:auto desktop:auto"
          paddingStart={`${GLYPH + GAP}px tablet:0px desktop:0px`}
          alignSelf="flex-start tablet:center desktop:center"
        >
          <XStack
            role="link"
            {...(isWeb && { tabIndex: 0 })}
            onPress={action.onPress}
            {...pressKeys(action.onPress, LINK_KEYS)}
            minHeight={44}
            alignItems="center"
            cursor="pointer"
            outlineWidth="focus-visible:2px"
            outlineColor="focus-visible:focusRing"
            outlineStyle="focus-visible:solid"
            outlineOffset="focus-visible:2px"
          >
            <Text
              {...TYPE_ROLE_STYLES.label}
              fontWeight="600"
              color="fgPrimary"
              textDecorationLine="underline"
              textUnderlineOffset={3}
              numberOfLines={1}
            >
              {action.label}
            </Text>
          </XStack>
        </XStack>
      ) : null}
    </XStack>
  );
};
