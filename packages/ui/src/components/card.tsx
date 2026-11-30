import { Platform } from 'react-native';
import { styled, YStack } from 'tamagui';

/**
 * One card on every platform (the owner, 2026-11-30): the `border.subtle` hairline plus the light card shadow
 * (`elevation.card`), which supersedes the kit sheet's shadowless iPhone card (N9). Android draws the shadow
 * as elevation. In dark it falls on a near-black canvas and shows nothing; surfaces step instead.
 */
const SHADOW =
  Platform.OS === 'android'
    ? { elevation: 1 }
    : {
        shadowColor: 'rgba(22,26,32,0.06)',
        shadowOffset: { width: 0, height: 1 },
        shadowRadius: 2,
        shadowOpacity: 1,
      };

/** `component.card`: `bg.surface`, a `border.subtle` hairline, radius 14 and 16 px padding. */
export const Card = styled(YStack, {
  name: 'Card',
  backgroundColor: 'bgSurface',
  borderRadius: 14,
  padding: 16,
  gap: '2',
  borderWidth: 1,
  borderColor: 'borderSubtle',
  ...SHADOW,
  variants: {
    interactive: {
      true: {
        cursor: 'pointer',
        // bg.hover is the state layer over bg.surface within a step in both modes, and stays a static style.
        backgroundColor: 'bgSurface hover:bgHover press:bgHover',
        opacity: 'press:1',
        scale: 'press:1',
        outlineWidth: 'focus-visible:2px',
        outlineColor: 'focus-visible:focusRing',
        outlineStyle: 'focus-visible:solid',
        outlineOffset: 'focus-visible:2px',
      },
    },
    elevated: {
      true: {
        shadowColor: 'rgba(22,26,32,0.22)',
        shadowRadius: 16,
        shadowOpacity: 1,
        shadowOffset: { width: 0, height: 12 },
      },
    },
    tone: {
      default: {},
      danger: {
        backgroundColor: 'statusDangerWash',
        borderColor: 'statusDangerBorder',
      },
      accent: {
        backgroundColor: 'bgHover',
      },
    },
  } as const,
  defaultVariants: {
    tone: 'default',
  },
});
