import { isWeb, styled, Text, XStack } from 'tamagui';
import { TYPE_PLATFORM, TYPE_ROLES, TYPE_SCALE, type TypeRole } from '../fonts';

const familyOf = (role: TypeRole) => {
  const spec = TYPE_SCALE[role];
  if (spec.face === 'ui') return '$body' as const;
  return spec.width === 125 ? ('$displayWide' as const) : ('$display' as const);
};

const metrics = (role: TypeRole, [fontSize, lineHeight]: readonly [number, number]) => ({
  fontSize,
  // CSS reads a bare number as a multiple of the font size, so web needs pixels.
  lineHeight: isWeb ? (`${lineHeight}px` as const) : lineHeight,
  ...(TYPE_SCALE[role].tracking !== undefined
    ? { letterSpacing: (TYPE_SCALE[role].tracking ?? 0) * fontSize }
    : {}),
});

/** One role: its face, weight and size for this platform; web takes the desktop sizes from 744 px (O52). */
const roleStyle = (role: TypeRole) => {
  const spec = TYPE_SCALE[role];
  const desktop = metrics(role, spec.desktop);
  return {
    fontFamily: familyOf(role),
    fontWeight: spec.weight,
    ...metrics(role, spec[TYPE_PLATFORM]),
    ...(spec.tabular ? { fontVariant: ['tabular-nums' as const] } : {}),
    ...(spec.maxScale !== undefined ? { maxFontSizeMultiplier: spec.maxScale } : {}),
    ...(isWeb ? { $tablet: desktop, $desktop: desktop } : {}),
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
