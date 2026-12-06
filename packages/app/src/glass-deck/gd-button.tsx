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
  type GdIconName,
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
  /** A leading icon (Today's Skip: `up`), 20 px like every button icon. */
  icon?: GdIconName;
  /** The accessible name when it says more than the label (Today's Skip, 3.10). */
  name?: string;
  /** Icon only: the label is not drawn (Today's compact Skip, 2.3); `name` or the label still names it. */
  iconOnly?: boolean;
  /** `aria-keyshortcuts` on the web. */
  shortcuts?: string;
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
  icon,
  name,
  iconOnly = false,
  shortcuts,
}: GdButtonProps) => {
  const { look, lens, color, text, reduced } = useGdButton(kind, todayRow);
  const [hover, setHover] = useState(false);
  const onLens = look.ground === 'lens';
  const body = (
    <>
      {icon === undefined ? null : <GdIcon name={icon} color={color} />}
      {iconOnly ? null : <Text style={[text, { color }]}>{label}</Text>}
      {look.arrow ? (
        // Only the primary's arrow moves on hover (today.html `.a-go:hover .i`).
        <View style={arrowStyle(hover && onLens, reduced)}>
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
      aria-label={name ?? label}
      {...(shortcuts === undefined ? {} : { 'aria-keyshortcuts': shortcuts })}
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
