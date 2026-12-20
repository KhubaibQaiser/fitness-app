import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { GD_FORM } from '@gymos/ui';
import { GdFieldMessage } from './gd-field-message';
import type { GdFieldProps } from './gd-field-types';
import { GdPasswordReveal } from './gd-password-reveal';
import { GdShake } from './gd-shake';
import { useGdField } from './use-gd-field';
import { useGdFieldMotion } from './use-gd-field-motion.native';
import { useGdForwardedRef } from './use-gd-forwarded-ref';
import { useGdWellShadow } from './use-gd-well-shadow.native';

const { field } = GD_FORM;

// iOS number pads have no return key. RN core draws its own toolbar with a Done button for them when a return
// key type or a button label is set and no inputAccessoryViewID is (RCTTextInputComponentView.mm
// setDefaultInputAccessoryView; TextInput.flow.js inputAccessoryViewButtonLabel). O461.
const PAD_MODES: ReadonlySet<string> = new Set(['numeric', 'decimal', 'tel']);
const PAD_TYPES: ReadonlySet<string> = new Set([
  'number-pad',
  'decimal-pad',
  'numeric',
  'phone-pad',
]);
const isNumberPad = (input: GdFieldProps['input']) =>
  input?.inputMode === undefined
    ? input?.keyboardType !== undefined && PAD_TYPES.has(input.keyboardType)
    : PAD_MODES.has(input.inputMode);

/**
 * Native: the field well (shared design.md 9.11). A `View` well with an absolutely placed label and a
 * full-size `TextInput` (`paddingTop: 26`); focus colours through `interpolateColor`. React Native has no
 * outline, so the 2 px focus ring is an inset shadow layer. A password field carries the reveal (9.12). The unit
 * sits at the label row's end and is spoken with the label (9.36); in a group (9.37) the well takes the red edge
 * from the group and the group's line replaces its own message.
 * Web: `gd-field.tsx`.
 */
export const GdField = ({
  id,
  label,
  value,
  onChangeText,
  required = false,
  placeholder,
  helper,
  error,
  password = false,
  shakeTrigger = 0,
  inputRef,
  input,
  unit,
  group,
  onBlur,
}: GdFieldProps) => {
  const f = useGdField({ id, required, helper, error, group });
  const boxShadow = useGdWellShadow({
    ...(f.edge === undefined ? {} : { edge: f.edge }),
    ...(f.focused ? { focusRing: f.c.focus } : {}),
  });
  const motion = useGdFieldMotion(f.focused, f.reduced, {
    well: f.c.well,
    field: f.fieldFill,
    ink2: f.c.ink2,
    ink: f.c.ink,
  });
  const [shown, setShown] = useState(false);
  const inner = useGdForwardedRef(inputRef, `GdField ${id}`);
  const reveal = () => {
    setShown((on) => !on);
    inner.current?.focus();
  };
  return (
    <View style={{ minWidth: 0 }}>
      <GdShake trigger={shakeTrigger}>
        <Animated.View
          style={[
            {
              height: field.height,
              borderRadius: field.radius,
              boxShadow,
            },
            motion.wellStyle,
          ]}
        >
          <Animated.Text
            style={[
              f.text.label,
              { position: 'absolute', start: field.labelStart, top: field.labelTop, zIndex: 1 },
              motion.labelStyle,
            ]}
            pointerEvents="none"
          >
            {label}
            {required ? (
              <Text
                accessibilityElementsHidden
                importantForAccessibility="no"
                style={{
                  color: f.c.flag,
                  fontWeight: field.asterisk.weight,
                  marginStart: field.asterisk.gap,
                }}
              >
                {field.asterisk.char}
              </Text>
            ) : null}
          </Animated.Text>
          {unit === undefined ? null : (
            // 9.36: the unit at the label row's right end; the label speaks it.
            <Text
              accessibilityElementsHidden
              importantForAccessibility="no"
              pointerEvents="none"
              style={[
                f.text.unit,
                {
                  position: 'absolute',
                  end: field.labelStart,
                  top: field.labelTop,
                  zIndex: 1,
                  color: f.c.ink2,
                },
              ]}
            >
              {unit.shown}
            </Text>
          )}
          <TextInput
            ref={inner}
            nativeID={id}
            accessibilityLabel={unit === undefined ? label : `${label}${unit.spoken}`}
            aria-invalid={f.invalid}
            {...(required ? { 'aria-required': true } : {})}
            // A grouped field has no message of its own: its group's line speaks for it (9.37).
            {...(group === undefined ? { accessibilityHint: f.error ?? f.helper } : {})}
            value={value}
            onChangeText={onChangeText}
            onFocus={f.onFocus}
            onBlur={() => {
              f.onBlur();
              onBlur?.();
            }}
            placeholder={placeholder}
            placeholderTextColor={f.c.placeholder}
            cursorColor={f.c.ink}
            selectionColor={f.c.ink}
            secureTextEntry={password && !shown}
            // Only when the screen names no return key: then React Native labels the button for the screen's own
            // key (returnKeyTypeToString, RCTTextInputComponentView.mm), so a `next` field reads Next, not Done.
            {...(isNumberPad(input) && input?.returnKeyType === undefined
              ? { returnKeyType: 'done', inputAccessoryViewButtonLabel: 'Done' }
              : {})}
            style={[
              f.text.value,
              {
                position: 'absolute',
                top: 0,
                bottom: 0,
                start: 0,
                end: 0,
                paddingTop: field.inputPadding.top,
                paddingBottom: field.inputPadding.bottom,
                paddingStart: field.inputPadding.horizontal,
                paddingEnd: password ? GD_FORM.reveal.inputPadEnd : field.inputPadding.horizontal,
                color: f.c.ink,
              },
            ]}
            {...input}
          />
          {password ? <GdPasswordReveal shown={shown} onToggle={reveal} /> : null}
        </Animated.View>
      </GdShake>
      {/* A grouped field is described by its group's one line (9.37), which the screen draws. */}
      {group === undefined ? (
        <GdFieldMessage id={f.messageId} helper={f.helper} error={f.error} />
      ) : null}
    </View>
  );
};
