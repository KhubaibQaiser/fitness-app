import { styled, Text, XStack } from 'tamagui';

/**
 * A link on sheet glass (O52): `fg.primary` with an underline. Brand-coloured text never sits directly
 * on glass, because one sheet tint must hold for every tenant.
 */
export const GlassLink = styled(Text, {
  color: '$fgPrimary',
  textDecorationLine: 'underline',
});

/** Chips inside glass sit on an opaque pill (tokens.md §9.1), never on the tint itself. */
export const OpaquePill = styled(XStack, {
  backgroundColor: '$bgSurface',
  borderRadius: 999,
  padding: 2,
  alignSelf: 'flex-start',
});
