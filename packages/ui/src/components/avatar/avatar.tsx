'use client';

import { Text } from 'tamagui';
import { avatarInitials, avatarSlot } from './avatar-color';

/**
 * Initials on one of six hues keyed by the client id (O66). Beside a name it is hidden from assistive
 * technology; `alone` makes it an image named by the client's name. One element per avatar, as roster rows
 * draw one each and Tamagui resolves every element's styles at runtime.
 */
export const Avatar = ({
  name,
  id,
  size = 40,
  alone = false,
}: {
  name: string;
  /** The client id, which picks the hue; the name stands in where a caller has no id. */
  id?: string;
  size?: number;
  alone?: boolean;
}) => {
  // The hue's fill and initials are theme keys (`component-theme-keys.ts`): the theme class picks the mode.
  const slot = avatarSlot(id ?? name);
  return (
    <Text
      {...(alone ? { role: 'img' as const, 'aria-label': name } : { 'aria-hidden': true })}
      width={size}
      height={size}
      flexShrink={0}
      borderRadius={size / 2}
      overflow="hidden"
      backgroundColor={`avatarBg${slot}`}
      color={`avatarFg${slot}`}
      textAlign="center"
      lineHeight={`${size}px`}
      fontFamily="heading"
      fontWeight="600"
      fontSize={Math.round(size * 0.38)}
    >
      {avatarInitials(name)}
    </Text>
  );
};
