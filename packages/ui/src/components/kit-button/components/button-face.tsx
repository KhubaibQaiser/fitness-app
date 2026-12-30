'use client';

import { Button, styled } from 'tamagui';
import { TYPE_ROLE_STYLES } from '../../typography';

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
