import { useState } from 'react';
import { Text, TextInput, View, type TextStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { GD_FORM } from '@gymos/ui';
import { GdPasswordReveal } from '../gd-password-reveal/gd-password-reveal';
import { GdShake } from '../gd-shake/gd-shake';
import { useGdWellShadow } from '../gd-well-section/use-gd-well-shadow.native';
import { useGdForwardedRef } from '../use-gd-forwarded-ref';
import { GdFieldMessage } from './components/gd-field-message/gd-field-message';
import type { GdFieldProps } from './gd-field-types';
import { useGdField } from './use-gd-field';
import { useGdFieldMotion } from './use-gd-field-motion.native';

const { field } = GD_FORM;

/**
 * Native: the field well (shared design.md 9.11). A `View` well with an absolutely placed label and a
 * full-size `TextInput` (`paddingTop: 26`); focus colours through `interpolateColor`. React Native has no
 * outline, so the 2 px focus ring is an inset shadow layer. A password field carries the reveal (9.12).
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
}: GdFieldProps) => {
  const f = useGdField({ id, required, helper, error });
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
                  fontWeight: String(field.asterisk.weight) as TextStyle['fontWeight'],
                  marginStart: field.asterisk.gap,
                }}
              >
                {field.asterisk.char}
              </Text>
            ) : null}
          </Animated.Text>
          <TextInput
            ref={inner}
            nativeID={id}
            accessibilityLabel={label}
            aria-invalid={f.invalid}
            {...(required ? { 'aria-required': true } : {})}
            accessibilityHint={f.error ?? f.helper}
            value={value}
            onChangeText={onChangeText}
            onFocus={f.onFocus}
            onBlur={f.onBlur}
            placeholder={placeholder}
            placeholderTextColor={f.c.placeholder}
            cursorColor={f.c.ink}
            selectionColor={f.c.ink}
            secureTextEntry={password && !shown}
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
      <GdFieldMessage id={f.messageId} helper={f.helper} error={f.error} />
    </View>
  );
};
