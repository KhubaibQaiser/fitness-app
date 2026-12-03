'use client';

import type { ComponentProps, ReactNode } from 'react';
import { Button, Spinner, styled, YStack } from 'tamagui';
import { TYPE_ROLE_STYLES } from './typography';

/**
 * The kit button face (O66). Sizes: `sm` is a 36 px face, `md` 44 px on phone and a 40 px face from 744 px,
 * `lg` 52 px for the one main action at the foot of a phone task screen. Faces under 44 px keep a 44 px target.
 * Labels use the label role at weight 600. Highlight in place, never scale.
 */
export const ButtonFace = styled(Button, {
  name: 'KitButton',
  // No v3 control size: they read v6 font keys (sm, base) that config v4 doesn't have.
  size: false,
  borderRadius: 10,
  borderWidth: 1,
  paddingHorizontal: 18,
  gap: '8px',
  ...TYPE_ROLE_STYLES.label,
  fontWeight: '600',
  scale: 'press:1',
  opacity: 'press:1 disabled:0.4',
  // Tamagui 3 takes state styles as flat clauses on each property, not pressStyle/hoverStyle objects.
  outlineWidth: 'focus-visible:2px',
  outlineColor: 'focus-visible:focusRing',
  outlineStyle: 'focus-visible:solid',
  outlineOffset: 'focus-visible:2px',
  variants: {
    // Not `size`: Tamagui Button treats `size` as a font-size token and warns on "md".
    density: {
      sm: { height: 36, minHeight: 36, paddingHorizontal: 14 },
      md: {
        height: '44px tablet:40px desktop:40px',
        minHeight: '44px tablet:40px desktop:40px',
      },
      lg: { height: 52, minHeight: 52, paddingHorizontal: 24 },
    },
  } as const,
  defaultVariants: { density: 'md' },
});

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
