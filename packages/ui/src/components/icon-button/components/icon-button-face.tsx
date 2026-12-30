import { Button, styled } from 'tamagui';
import { ROW_CONTROL_BORDER } from '../../row-styles';

const SQUARE = {
  width: 44,
  height: 44,
  minWidth: 44,
  minHeight: 44,
  maxWidth: 44,
  maxHeight: 44,
  padding: 0,
} as const;

/** The icon-only button's face: 44 px at every density. `IconButton` adds the state layer. */
export const IconFace = styled(Button, {
  name: 'IconButton',
  // No v3 control size: they read v6 font keys (sm, base) that config v4 doesn't have.
  size: false,
  role: 'button',
  tabIndex: 0,
  cursor: 'pointer',
  ...SQUARE,
  paddingHorizontal: 0,
  paddingVertical: 0,
  borderRadius: 1_000,
  alignItems: 'center',
  justifyContent: 'center',
  flexDirection: 'row',
  borderWidth: 0,
  borderColor: 'transparent',
  color: 'fgPrimary',
  fontFamily: 'heading',
  fontWeight: '700',
  fontSize: 20,
  opacity: 'hover:1 press:1 disabled:0.4',
  scale: 'press:1',
  // Tamagui 3 takes state styles as flat clauses on each property, not focusVisibleStyle objects.
  outlineWidth: 'focus-visible:2px',
  outlineColor: 'focus-visible:focusRing',
  outlineStyle: 'focus-visible:solid',
  outlineOffset: 'focus-visible:2px',
  variants: {
    tone: {
      // The secondary button's look: the control border.
      ghost: { borderWidth: 1, borderColor: `${ROW_CONTROL_BORDER} hover:borderControlStrong` },
      bare: { borderWidth: 0 },
    },
    active: {
      true: { backgroundColor: 'actionWash', color: 'actionText' },
      false: {},
    },
    // Every density keeps the 44 px target; only the glyph's font size changes.
    density: {
      md: { ...SQUARE, fontSize: 20 },
      xs: { ...SQUARE, fontSize: 14 },
      xxs: { ...SQUARE, fontSize: 12 },
    },
  } as const,
  defaultVariants: { tone: 'bare', density: 'md' },
});
