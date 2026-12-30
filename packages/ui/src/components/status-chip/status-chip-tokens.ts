import {
  AlertTriangle,
  Bell,
  Calendar,
  Check,
  ClipboardList,
  Clock,
  Flag,
  Info,
  Pencil,
  Scale,
  ShieldAlert,
  Target,
  UserPlus,
  type GymosIcon,
} from '../../icons';
import { ROW_CONTROL_BORDER } from '../row-styles';

export type StatusChipTone =
  'calm' | 'warning' | 'danger' | 'info' | 'warningSolid' | 'severeAllergy' | 'draft';

/** Each status's own glyph by name, so F2's `StatusWords.icon` picks it (#238); the tone's glyph is the default. */
export const GLYPHS = {
  AlertTriangle,
  Bell,
  Calendar,
  Check,
  ClipboardList,
  Clock,
  Flag,
  Info,
  Pencil,
  Scale,
  ShieldAlert,
  Target,
  UserPlus,
} satisfies Record<string, GymosIcon>;
export type StatusChipIcon = keyof typeof GLYPHS;

type ToneStyle = { bg: string; fg: string; icon: string; border: string; glyph: GymosIcon };

/** `component.chip` in the token JSON: wash fill, wash text, the status text on the icon; always icon plus word. */
export const TONES: Record<StatusChipTone, ToneStyle> = {
  // The words take the wash text, 6.04:1 on a hovered row in light (statusSuccessText is 4.28:1 there).
  calm: {
    bg: 'transparent',
    fg: 'statusSuccessWashText',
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
  // A control border: on a hovered or pressed row it steps to border.controlStrong, as the row's buttons do (O66).
  draft: {
    bg: 'transparent',
    fg: 'fgSecondary',
    icon: 'fgSecondary',
    border: ROW_CONTROL_BORDER,
    glyph: Pencil,
  },
};
