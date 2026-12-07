import type { ViewProps } from 'tamagui';

/**
 * A web style for a Tamagui `View` in a `.tsx` file that has a `.native.tsx` twin. The mobile typecheck reads
 * these web files too, and there Tamagui's style type rejects web-only keys (outline, `boxShadow` strings,
 * `backgroundImage`) and React Native's `ViewStyle`. Taking the style as a plain object here keeps that check
 * out of each call, with no cast.
 */
export const gdWebStyle = (style: object): ViewProps['style'] => style;
