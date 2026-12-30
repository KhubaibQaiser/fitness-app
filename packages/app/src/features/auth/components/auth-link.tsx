'use client';

import { useState } from 'react';
import { Text, type TextStyle } from 'react-native';
import { View } from 'tamagui';
import { GdIcon } from '@gymos/ui';
import { GdPressable } from '../../../glass-deck/gd-pressable/gd-pressable';
import { AUTH } from '../auth-spec';
import { useAuthLook } from '../use-auth-look';

const { link } = AUTH;

/** The underline: 1 px in `rule`, 4 px under the text (5.6). Thickness and offset are web only (open point 12). */
type Underline = TextStyle & { textDecorationThickness: number; textUnderlineOffset: number };
const underline = (rule: string): Underline => ({
  textDecorationLine: 'underline',
  textDecorationColor: rule,
  textDecorationThickness: 1,
  textUnderlineOffset: 4,
});

/**
 * A text button of the panel (auth design.md 5.6). Quiet: `ink-2` 500, underlined, `ink` on hover over
 * 140 ms. Strong (the way to the other form): `ink` 650, no underline. Its icon draws in its colour.
 */
export const AuthLink = ({
  label,
  spoken,
  onPress,
  strong = false,
  icon,
}: {
  label: string;
  spoken?: string;
  onPress: () => void;
  strong?: boolean;
  icon?: 'rightArrow' | 'leftArrow' | undefined;
}) => {
  const { c, type, reduced } = useAuthLook();
  const [hover, setHover] = useState(false);
  const color = strong || hover ? c.ink : c.ink2;
  const transition: TextStyle & { transition: string } = {
    transition: `color ${link.hoverMs}ms linear`,
  };
  // The icon is the words' colour and fades with them: the class carries the same 140 ms `linear` on its stroke.
  const glyph =
    icon === undefined ? null : (
      <View className="gd-auth-ico">
        <GdIcon name={icon} use="kind" color={color} />
      </View>
    );
  return (
    <GdPressable
      role="button"
      {...(spoken === undefined ? {} : { 'aria-label': spoken })}
      onPress={onPress}
      onHoverIn={() => setHover(true)}
      onHoverOut={() => setHover(false)}
      style={{ borderRadius: link.radius }}
      contentStyle={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: link.gap,
        minHeight: link.minHeight,
        paddingHorizontal: link.padX,
        borderRadius: link.radius,
      }}
    >
      {icon === 'leftArrow' ? glyph : null}
      <Text
        style={[
          strong ? type.linkStrong : type.link,
          { color },
          strong ? null : underline(c.rule),
          reduced ? null : transition,
        ]}
      >
        {label}
      </Text>
      {icon === 'rightArrow' ? glyph : null}
    </GdPressable>
  );
};
