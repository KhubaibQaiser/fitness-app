'use client';

import { Pressable, View, type ViewStyle } from 'react-native';
import { useGdPress } from '@gymos/ui';
import type { GdPressableProps } from './gd-pressable-types';

/** Text cannot be selected on a pressable (9.2). */
const NO_SELECT: ViewStyle & { userSelect: 'none' } = { userSelect: 'none' };
const BASE = { position: 'relative', color: 'inherit' } as const;

/**
 * Web: a control with the Glass Deck press (shared design.md 9.2, 10.3): scale .96 in 80 ms, back on the
 * control spring; reduced motion dims to .8. A disabled control does not press. Native: `.native.tsx`.
 */
export const GdPressable = ({
  style,
  contentStyle,
  hitSlopY = 0,
  // Native only: here the content style is merged onto the pressable, which `style` already sizes.
  fill: _nativeOnly,
  disabled,
  children,
  ...rest
}: GdPressableProps) => {
  const press = useGdPress();
  return (
    <Pressable
      {...rest}
      {...(disabled === true ? { disabled } : { onPressIn: press.onPressIn })}
      onPressOut={press.onPressOut}
      style={[BASE, NO_SELECT, style, contentStyle, press.style]}
    >
      {hitSlopY > 0 ? (
        <View
          aria-hidden
          style={{ position: 'absolute', top: -hitSlopY, bottom: -hitSlopY, start: 0, end: 0 }}
        />
      ) : null}
      {children}
    </Pressable>
  );
};
