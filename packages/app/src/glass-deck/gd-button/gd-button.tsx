'use client';

import { useState } from 'react';
import { Text, View, type ViewStyle } from 'react-native';
import { GlassDeckSurface } from '@gymos/platform';
import {
  cssBezier,
  GD_BEZIER,
  GD_BUTTON,
  GD_FORM,
  GD_MS,
  gdGoCanPress,
  gdGoState,
  gdGoWords,
  GdIcon,
  GlassDeckRecipe,
  type GdButtonKind,
  type GdIconName,
} from '@gymos/ui';
import { GdPressable } from '../gd-pressable/gd-pressable';
import { GdButtonRing } from './components/gd-button-ring/gd-button-ring';
import { GdGoBody } from './components/gd-go-body/gd-go-body';
import type { GdButtonForm } from './gd-go-types';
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
  /** A trailing right arrow after the label on a kind that has none of its own (the check-in's "Open WhatsApp"). */
  arrow?: boolean;
  /** The accessible name when it says more than the label (Today's Skip, 3.10). */
  name?: string;
  /** Icon only: the label is not drawn (Today's compact Skip, 2.3); `name` or the label still names it. */
  iconOnly?: boolean;
  /** `aria-keyshortcuts` on the web. */
  shortcuts?: string;
  /** `link` for a button that goes to another screen ("New client"); default `button`. */
  role?: 'button' | 'link';
  /** Extra touch height above and below (the 40 px header button keeps a 44 px target through it). */
  hitSlopY?: number;
  /**
   * The primary of a form (9.14): full width, 4 px more above it than the panel's gap, clipping. While
   * `phase` is `waiting` the label rolls to `waitingLabel`, a band of light crosses and the button says
   * `aria-busy`; on `success` the check draws. It is never disabled or dimmed; a press does nothing until
   * it is idle again. Primary only.
   */
  form?: GdButtonForm;
  /**
   * A box the screen sizes itself (the check-in's action bar: 48 or 56 tall, radius 18): its height, radius and
   * side padding. A form primary with a box fills its own container and takes no extra space above it.
   */
  box?: { height?: number; radius: number; padX?: number; type?: { size: number; line: number } };
  /** An icon in place of the primary's trailing arrow (the check-in's "Done" carries `check`, 5.14). */
  end?: GdIconName;
  /** A primary without its trailing arrow (the client page's "Save note", 5.12; the task forms' "Save vitals"). */
  bare?: boolean;
};

/** A press while the form's button waits or has succeeded does nothing (9.14). */
const ignorePress = () => undefined;

/** The primary's arrow moves 3 px on hover over 240 ms `out`; the transition is web only. */
const arrowStyle = (hover: boolean, reduced: boolean): ViewStyle & { transition?: string } => ({
  transform: [{ translateX: hover ? GD_BUTTON.arrowHoverPx : 0 }],
  ...(reduced ? {} : { transition: `transform ${GD_MS.move}ms ${cssBezier(GD_BEZIER.out)}` }),
});

/**
 * A button (shared design.md 9.2): action, primary, quiet (far glass), `btn2` (the empty note's), cancel
 * (the field well with the `rule` ring) or `header` (a screen's primary in its header, the primary's lens in
 * a 40 px box). Pressing scales it .96 on the control spring.
 */
export const GdButton = ({
  kind,
  label,
  onPress,
  disabled = false,
  todayRow = false,
  icon,
  arrow: trailing = false,
  name,
  iconOnly = false,
  shortcuts,
  role = 'button',
  hitSlopY = 0,
  form,
  box,
  end,
  bare = false,
}: GdButtonProps) => {
  if (form !== undefined && kind !== 'primary')
    throw new Error(`GdButton: form is for the primary, not ${kind}`);
  const { look: kindLook, lens, color, text: kindText, reduced } = useGdButton(kind, todayRow);
  const text =
    box?.type === undefined
      ? kindText
      : { ...kindText, fontSize: box.type.size, lineHeight: box.type.line };
  const look =
    box === undefined
      ? kindLook
      : {
          ...kindLook,
          height: box.height,
          heightIsMin: false,
          radius: box.radius,
          padX: box.padX ?? kindLook.padX,
        };
  // The header size draws its own focus ring (`GdButtonRing`), on whatever screen it stands.
  const ringed = kind === 'header';
  const [hover, setHover] = useState(false);
  const onLens = look.ground === 'lens';
  const arrow = (
    // Only the primary's arrow moves on hover (today.html `.a-go:hover .i`).
    <View style={arrowStyle(hover && onLens, reduced)}>
      <GdIcon name={end ?? 'rightArrow'} color={color} />
    </View>
  );
  const go = form === undefined ? undefined : gdGoState(form.phase, reduced);
  const body =
    form === undefined ? (
      <>
        {icon === undefined ? null : <GdIcon name={icon} use={look.iconUse} color={color} />}
        {iconOnly ? null : <Text style={[text, { color }]}>{label}</Text>}
        {(look.arrow && !bare) || trailing ? arrow : null}
        {ringed ? <GdButtonRing /> : null}
      </>
    ) : (
      <GdGoBody
        label={label}
        form={form}
        textStyle={text}
        color={color}
        arrow={bare ? null : arrow}
      />
    );
  const row: ViewStyle = {
    // A form primary keeps its own height: `flex: 1`'s zero basis beat it in a column of unset height.
    ...(form === undefined ? { flex: 1 } : { flexGrow: 1 }),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: look.gap,
    ...(look.padStart === undefined
      ? { paddingHorizontal: look.padX }
      : { paddingStart: look.padStart, paddingEnd: look.padX }),
    borderRadius: look.radius,
    ...(onLens ? { backgroundColor: lens } : {}),
    ...(form === undefined ? {} : { overflow: 'hidden' as const }),
    ...(look.shadow === undefined ? {} : { boxShadow: look.shadow }),
  };
  return (
    <GdPressable
      role={role}
      fill
      hitSlopY={hitSlopY}
      aria-label={form === undefined ? (name ?? label) : gdGoWords(label, form)}
      {...(ringed ? { dataSet: { gdButtonRing: 'true' } } : {})}
      {...(shortcuts === undefined ? {} : { 'aria-keyshortcuts': shortcuts })}
      disabled={disabled}
      onPress={form === undefined || gdGoCanPress(form.phase) ? onPress : ignorePress}
      {...(go?.busy === true ? { 'aria-busy': true } : {})}
      onHoverIn={() => setHover(true)}
      onHoverOut={() => setHover(false)}
      style={{
        ...(look.height === undefined
          ? {}
          : look.heightIsMin
            ? { minHeight: look.height }
            : { height: look.height }),
        borderRadius: look.radius,
        ...(disabled ? { opacity: GD_BUTTON.disabledOpacity } : {}),
        ...(form === undefined
          ? {}
          : { width: '100%', ...(box === undefined ? { marginTop: GD_FORM.go.extraTop } : {}) }),
        ...(go === undefined || go.opacity === 1 ? {} : { opacity: go.opacity }),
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
