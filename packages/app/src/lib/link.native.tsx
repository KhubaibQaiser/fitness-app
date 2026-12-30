'use client';

import { Children, cloneElement, type ReactElement } from 'react';
import type { GestureResponderEvent } from 'react-native';
import { useNativeLink } from './use-native-link.native';

type PressableChild = ReactElement<{
  onPress?: (e?: GestureResponderEvent) => void;
  role?: string;
  accessible?: boolean;
  disabled?: boolean;
  'aria-disabled'?: boolean | 'true' | 'false';
}>;

type Props = { href: string; target?: '_blank'; children: PressableChild };

/**
 * Native: hands navigation to the child as its own onPress, so the control has one press owner.
 * solito's Link wraps the child in a Pressable; a Tamagui child with pressStyle (an interactive
 * Card, IconButton, the buttons) owns its press too, and from Expo SDK 58 the inner owner wins
 * the tap, so the Link never fired. Web: see `link.tsx`.
 */
export const Link = ({ href, children }: Props) => {
  const navigate = useNativeLink(href);
  const child = Children.only(children);
  const ariaDisabled = child.props['aria-disabled'];
  const disabled =
    child.props.disabled === true || ariaDisabled === true || ariaDisabled === 'true';
  return cloneElement(child, {
    // What solito's Pressable gave screen readers: one focusable link (a menu row keeps its role).
    accessible: true,
    role: child.props.role ?? 'link',
    onPress: (e?: GestureResponderEvent) => {
      child.props.onPress?.(e);
      if (disabled || e?.defaultPrevented) return;
      navigate(e);
    },
  });
};
