'use client';

import type { ReactNode } from 'react';
import { isWeb, Text, XStack, YStack } from 'tamagui';
import { AlertTriangle, Check, Info, type GymosIcon } from '../icons';
import { pressKeys } from './key-press';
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
 * The action looks like a text link (the kit sheet's and Today's `.b-act`): label role at 600, underlined, a 44 px
 * target, but is a button, since it acts in place. It trails the text, centred, from 744 px; on phones it sits
 * under the text, in the text's column.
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
      {/* The mock's grid column 2: a zero basis keeps a long body beside the icon instead of wrapping under it. */}
      {/* No gap: the mocks' title and body are paragraphs with no margin (`.banner p`). */}
      <YStack flexGrow={1} flexShrink={1} flexBasis={0} minWidth={0}>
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
          {/* A button, not the mocks' <a>: "Try again" acts in place (Phase 2). It keeps the text-link look. */}
          <XStack
            role="button"
            // Native: one accessibility element, so VoiceOver reads a "Try again" button, not its text.
            {...(isWeb ? { tabIndex: 0 } : { accessible: true })}
            onPress={action.onPress}
            {...pressKeys(action.onPress)}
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
              // Not numberOfLines: its overflow: hidden on web clips the underline, 3 px below the line box.
              whiteSpace="nowrap"
            >
              {action.label}
            </Text>
          </XStack>
        </XStack>
      ) : null}
    </XStack>
  );
};
