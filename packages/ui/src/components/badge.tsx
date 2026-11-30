import { Text } from 'tamagui';

export type BadgeTone =
  'danger' | 'warning' | 'success' | 'neutral' | 'primary' | 'accent' | 'milestone' | 'alert';

const BADGE_BG: Record<BadgeTone, string> = {
  danger: 'dangerMuted',
  warning: 'warningMuted',
  success: 'successMuted',
  neutral: 'elevatedBg',
  primary: 'primaryMuted',
  accent: 'primaryMuted',
  milestone: 'milestoneMuted',
  alert: 'dangerMuted',
};

// F1c: each status's text tone for its own wash.
const BADGE_FG: Record<BadgeTone, string> = {
  danger: 'danger',
  warning: 'statusWarningWashText',
  success: 'statusSuccessWashText',
  neutral: 'textMuted',
  primary: 'actionWashText',
  accent: 'actionWashText',
  milestone: 'accentAquaWashText',
  alert: 'danger',
};

/**
 * Today's word pill, which screens move to `StatusChip` (icon plus word) in their S tasks. One element per
 * badge, as roster rows draw up to three each and Tamagui resolves every element's styles at runtime.
 */
export const Badge = ({ tone = 'neutral', label }: { tone?: BadgeTone; label: string }) => (
  <Text
    backgroundColor={BADGE_BG[tone]}
    color={BADGE_FG[tone]}
    borderRadius={999}
    overflow="hidden"
    paddingHorizontal="2"
    paddingVertical="0-5"
    alignSelf="flex-start"
    fontFamily="heading"
    fontSize={12}
    lineHeight="16px"
    fontWeight="500"
  >
    {label}
  </Text>
);
