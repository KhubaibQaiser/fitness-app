'use client';

import type { ComponentProps, ReactNode } from 'react';
import { Spinner, YStack } from 'tamagui';
import { ButtonFace } from './components/button-face';

export type KitButtonProps = Omit<ComponentProps<typeof ButtonFace>, 'icon'> & {
  /** Keeps the width and accessible name, sets `aria-busy` and stays enabled; a press while loading does nothing. */
  loading?: boolean;
  /** A glyph before the label, 8 px from it (the mocks' `.btn .lbl`); hidden from assistive technology. */
  icon?: ReactNode;
};

const FILL = {
  position: 'absolute',
  top: 0,
  bottom: 0,
  insetInlineStart: 0,
  insetInlineEnd: 0,
} as const;
/** The web target: 44 px around a 36 px (small) or 40 px (from 744 px) face; native uses `hitSlop`. */
const HIT_SM = -5;
const HIT_MD = '0px tablet:-3px desktop:-3px';
/** Native: 44 pt around the small face, and around the 40 pt tablet face without an overflowing child (N9). */
const SLOP_SM = { top: 4, bottom: 4 };
const SLOP_MD = { top: 2, bottom: 2 };

export const KitButton = ({
  loading = false,
  onPress,
  children,
  icon,
  density = 'md',
  spinner,
  face: Face = ButtonFace,
  ...rest
}: KitButtonProps & { spinner: string; face?: typeof ButtonFace }) => {
  const short = density === 'sm';
  const hit = short ? HIT_SM : HIT_MD;
  return (
    <Face
      {...rest}
      density={density}
      {...(loading
        ? { 'aria-busy': true, color: 'transparent', cursor: 'progress' }
        : onPress
          ? { onPress }
          : {})}
      {...(density === 'lg' ? {} : { hitSlop: short ? SLOP_SM : SLOP_MD })}
    >
      {density === 'lg' ? null : <YStack aria-hidden {...FILL} top={hit} bottom={hit} />}
      {/* Kept in the flow while loading, so the width holds; hidden with the label under the spinner. */}
      {icon ? (
        <YStack aria-hidden opacity={loading ? 0 : 1}>
          {icon}
        </YStack>
      ) : null}
      {children}
      {loading ? (
        <YStack {...FILL} alignItems="center" justifyContent="center">
          <Spinner color={spinner} />
        </YStack>
      ) : null}
    </Face>
  );
};
