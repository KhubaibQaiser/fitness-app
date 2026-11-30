import { isWeb, styled, Text, XStack } from 'tamagui';
import { fonts, TYPE_PLATFORM, TYPE_ROLES, TYPE_SCALE, type TypeRole } from '../fonts';

const familyOf = (role: TypeRole) => {
  const spec = TYPE_SCALE[role];
  const font = spec.face === 'ui' ? 'body' : spec.width === 125 ? 'displayWide' : 'display';
  // Tamagui 3 web points a font token at its family only for a text's own fontFamily prop (the font_<name>
  // class), never for a styled default, so web names the family itself.
  return isWeb ? fonts[font].family : (`$${font}` as const);
};

const px = (value: number) => `${Number(value.toFixed(2))}px` as const;
/** Web: the phone value, and the desktop value from 744 px through Tamagui 3's tablet and desktop clauses (O52). */
const fromTablet = (phone: number, desktop: number) =>
  `${px(phone)} tablet:${px(desktop)} desktop:${px(desktop)}` as const;

/** One role: its face, weight and size for this platform; web takes the desktop sizes from 744 px (O52). */
const roleStyle = (role: TypeRole) => {
  const spec = TYPE_SCALE[role];
  const [size, leading] = spec[TYPE_PLATFORM];
  const [desktopSize, desktopLeading] = spec.desktop;
  const tracking = spec.tracking;
  return {
    fontFamily: familyOf(role),
    fontWeight: spec.weight,
    fontSize: isWeb ? fromTablet(size, desktopSize) : size,
    // Pixels on both: CSS and Tamagui 3's native text metrics read a bare number as a multiple of the font size.
    lineHeight: isWeb ? fromTablet(leading, desktopLeading) : px(leading),
    ...(tracking !== undefined
      ? {
          letterSpacing: isWeb
            ? fromTablet(tracking * size, tracking * desktopSize)
            : tracking * size,
        }
      : {}),
    ...(spec.tabular ? { fontVariant: ['tabular-nums' as const] } : {}),
    ...(spec.maxScale !== undefined ? { maxFontSizeMultiplier: spec.maxScale } : {}),
  };
};

/**
 * The style of each type role, for components to spread into `styled(Text, …)`:
 * `styled(Text, { ...TYPE_ROLE_STYLES.chip })`. F5's kit builds its text components on these.
 */
export const TYPE_ROLE_STYLES = Object.fromEntries(
  TYPE_ROLES.map((role) => [role, roleStyle(role)]),
) as Record<TypeRole, ReturnType<typeof roleStyle>>;
const roles = TYPE_ROLE_STYLES;

// Today's names, drawn from the role scale: the legacy aliases screens use until F5 and the S tasks.

/** Page titles: the displayTitle role. */
export const Title = styled(Text, { name: 'Title', color: 'color', ...roles.displayTitle });

export const Body = styled(Text, { name: 'Body', color: 'color', ...roles.body });

/** Secondary lines: the caption role in the muted colour. */
export const Muted = styled(Text, { name: 'Muted', color: 'textMuted', ...roles.caption });

export const SectionTitle = styled(Text, {
  name: 'SectionTitle',
  color: 'textMuted',
  ...roles.label,
  textTransform: 'uppercase',
  letterSpacing: '1.4px',
  marginTop: '1',
});

export const Row = styled(XStack, {
  name: 'Row',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '3',
});
