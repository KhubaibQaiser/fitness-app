'use client';

import { useState } from 'react';
import { Text, View, type ViewStyle } from 'react-native';
import { GlassDeckSurface } from '@gymos/platform';
import {
  cssBezier,
  GD_BEZIER,
  GD_BUTTON,
  GD_MS,
  GdIcon,
  GlassDeckRecipe,
  type GdButtonKind,
} from '@gymos/ui';
import { GdPressable } from './gd-pressable';
import { useGdButton } from './use-gd-button';

export type GdButtonProps = {
  kind: GdButtonKind;
  label: string;
  onPress: () => void;
  /** A disabled button sits at opacity .4 and takes no pointer events. */
  disabled?: boolean;
  /** The phone Today row's smaller buttons (46 high, 15 px). */
  todayRow?: boolean;
};

/** The primary's arrow moves 3 px on hover over 240 ms `out`; the transition is web only. */
const arrowStyle = (hover: boolean, reduced: boolean) =>
  ({
    transform: [{ translateX: hover ? GD_BUTTON.arrowHoverPx : 0 }],
    ...(reduced ? {} : { transition: `transform ${GD_MS.move}ms ${cssBezier(GD_BEZIER.out)}` }),
  }) as unknown as ViewStyle;

/**
 * A button (shared design.md 9.2): action, primary, quiet (far glass), `btn2` (the empty note's) or cancel
 * (the field well with the `rule` ring). Pressing scales it .96 on the control spring.
 */
export const GdButton = ({
  kind,
  label,
  onPress,
  disabled = false,
  todayRow = false,
}: GdButtonProps) => {
  const { look, lens, color, text, reduced } = useGdButton(kind, todayRow);
  const [hover, setHover] = useState(false);
  const onLens = look.ground === 'lens';
  const body = (
    <>
      <Text style={[text, { color }]}>{label}</Text>
      {look.arrow ? (
        <View style={arrowStyle(hover, reduced)}>
          <GdIcon name="rightArrow" color={color} />
        </View>
      ) : null}
    </>
  );
  const row: ViewStyle = {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: look.gap,
    paddingHorizontal: look.padX,
    borderRadius: look.radius,
    ...(onLens ? { backgroundColor: lens } : {}),
    ...(look.shadow === undefined ? {} : { boxShadow: look.shadow }),
  };
  return (
    <GdPressable
      role="button"
      aria-label={label}
      disabled={disabled}
      onPress={onPress}
      onHoverIn={() => setHover(true)}
      onHoverOut={() => setHover(false)}
      style={{
        ...(look.heightIsMin ? { minHeight: look.height } : { height: look.height }),
        borderRadius: look.radius,
        ...(disabled ? { opacity: GD_BUTTON.disabledOpacity } : {}),
      }}
      contentStyle={look.ground === 'far' || look.ground === 'field' ? undefined : row}
    >
      {look.ground === 'far' ? (
        <GlassDeckSurface depth="far" radius={look.radius} style={row}>
          {body}
        </GlassDeckSurface>
      ) : look.ground === 'field' ? (
        <GlassDeckRecipe recipe="field" fieldRing="rule" radius={look.radius} style={row}>
          {body}
        </GlassDeckRecipe>
      ) : (
        body
      )}
    </GdPressable>
  );
};
