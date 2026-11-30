import { Text, XStack } from 'tamagui';
import { AlertTriangle, Check, Info, Pencil, ShieldAlert, type GymosIcon } from '../icons';
import { TYPE_ROLE_STYLES } from './typography';

export type StatusChipTone =
  'calm' | 'warning' | 'danger' | 'info' | 'warningSolid' | 'severeAllergy' | 'draft';

type ToneStyle = { bg: string; fg: string; icon: string; border: string; glyph: GymosIcon };

/** `component.chip` in the token JSON: wash fill, wash text, the status text on the icon; always icon plus word. */
const TONES: Record<StatusChipTone, ToneStyle> = {
  calm: {
    bg: 'transparent',
    fg: 'statusSuccessText',
    icon: 'statusSuccessText',
    border: 'transparent',
    glyph: Check,
  },
  warning: {
    bg: 'statusWarningWash',
    fg: 'statusWarningWashText',
    icon: 'statusWarningText',
    border: 'transparent',
    glyph: AlertTriangle,
  },
  danger: {
    bg: 'statusDangerWash',
    fg: 'statusDangerWashText',
    icon: 'statusDangerText',
    border: 'transparent',
    glyph: AlertTriangle,
  },
  info: {
    bg: 'statusInfoWash',
    fg: 'statusInfoWashText',
    icon: 'statusInfoText',
    border: 'transparent',
    glyph: Info,
  },
  // The amber fill is under 3:1 on light surfaces, so it carries its border.
  warningSolid: {
    bg: 'statusWarningSolid',
    fg: 'statusWarningOnSolid',
    icon: 'statusWarningOnSolid',
    border: 'statusWarningBorder',
    glyph: AlertTriangle,
  },
  // O66 A8: the danger border, as the fill is 2.92:1 on dark bg.surface. Never tenant-coloured, never glass.
  severeAllergy: {
    bg: 'statusDangerSolid',
    fg: 'statusDangerOnSolid',
    icon: 'statusDangerOnSolid',
    border: 'statusDangerBorder',
    glyph: ShieldAlert,
  },
  draft: {
    bg: 'transparent',
    fg: 'fgSecondary',
    icon: 'fgSecondary',
    border: 'borderControl',
    glyph: Pencil,
  },
};

/**
 * A status chip: icon plus word in the chip role, 12/16 at 600 (O66). Text only for assistive technology:
 * the words carry the meaning and the icon is hidden. The draft chip has a dashed border and a pencil.
 */
export const StatusChip = ({ tone, label }: { tone: StatusChipTone; label: string }) => {
  const t = TONES[tone];
  const Glyph = t.glyph;
  return (
    <XStack
      alignSelf="flex-start"
      alignItems="center"
      gap={6}
      height={24}
      paddingHorizontal={tone === 'calm' ? 0 : 8}
      borderRadius={6}
      borderWidth={tone === 'calm' ? 0 : 1}
      borderStyle={tone === 'draft' ? 'dashed' : 'solid'}
      borderColor={t.border}
      backgroundColor={t.bg}
    >
      <XStack aria-hidden>
        <Glyph size={14} color={t.icon} />
      </XStack>
      <Text {...TYPE_ROLE_STYLES.chip} fontWeight="600" color={t.fg} numberOfLines={1}>
        {label}
      </Text>
    </XStack>
  );
};
