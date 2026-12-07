'use client';

import { useState } from 'react';
import { View as RnView, Text, TextInput, type TextStyle, type ViewStyle } from 'react-native';
import { View, type ViewProps } from 'tamagui';
import { GD_FORM, GD_FORM_STYLE_HREF, GD_MS, gdFormWebCss, gdWellShadowCss } from '@gymos/ui';
import { GdFieldMessage } from './gd-field-message';
import type { GdFieldProps } from './gd-field-types';
import { GdPasswordReveal } from './gd-password-reveal';
import { GdShake } from './gd-shake';
import { useGdField } from './use-gd-field';
import { useGdForwardedRef } from './use-gd-forwarded-ref';

const { field } = GD_FORM;

/** The doc's outline focus ring, drawn inside at -2 px; React Native's types have no outline keys. */
const ringStyle = (color: string) =>
  ({
    outlineStyle: 'solid',
    outlineWidth: field.focusRing,
    outlineOffset: field.focusRingOffset,
    outlineColor: color,
  }) as unknown as ViewStyle;

/**
 * Web: a text field as one recessed well with its label and value inside it (shared design.md 9.11, the one
 * field look). The input covers the whole well, so a tap anywhere focuses it. Focus (on `:focus`) fills the
 * well with `field`, cuts in a 2 px ring and turns the label to `ink`; an error adds a soft edge and shows
 * under the well in place of the helper line. A password field carries the reveal (9.12). Native: `.native.tsx`.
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
  const [shown, setShown] = useState(false);
  const inner = useGdForwardedRef(inputRef, `GdField ${id}`);
  const reveal = () => {
    setShown((on) => !on);
    inner.current?.focus();
  };
  const inputStyle = {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: 0,
    end: 0,
    // The doc's "full width and height": without them the browser sizes the input by its own rules and the value sits 1 px high.
    width: '100%',
    height: '100%',
    paddingTop: field.inputPadding.top,
    paddingBottom: field.inputPadding.bottom,
    paddingStart: field.inputPadding.horizontal,
    paddingEnd: password ? GD_FORM.reveal.inputPadEnd : field.inputPadding.horizontal,
    color: f.c.ink,
    caretColor: f.c.ink,
    outlineStyle: 'none',
    textOverflow: 'ellipsis',
    ...f.text.value,
  } as unknown as TextStyle;
  return (
    <RnView style={{ minWidth: 0 }}>
      <style href={GD_FORM_STYLE_HREF} precedence="default">
        {gdFormWebCss()}
      </style>
      <GdShake trigger={shakeTrigger}>
        <View
          className={`gd-field-ease${f.reduced ? ' gd-rm' : ''}`}
          // The mobile typecheck reads this web file too and its Tamagui style type rejects the web style.
          style={
            // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion
            {
              position: 'relative',
              height: field.height,
              borderRadius: field.radius,
              backgroundColor: f.focused ? f.fieldFill : f.c.well,
              boxShadow: gdWellShadowCss(f.mode, f.edge),
              ...(f.focused ? ringStyle(f.c.focus) : null),
            } as ViewProps['style']
          }
        >
          <Text
            style={[
              f.text.label,
              {
                position: 'absolute',
                start: field.labelStart,
                top: field.labelTop,
                zIndex: 1,
                color: f.focused ? f.c.ink : f.c.ink2,
                pointerEvents: 'none',
                transition: `color ${f.reduced ? GD_MS.reduced : field.labelMs}ms linear`,
              } as unknown as TextStyle,
            ]}
          >
            {label}
            {required ? (
              <Text
                aria-hidden
                style={{
                  color: f.c.flag,
                  fontWeight: String(field.asterisk.weight) as TextStyle['fontWeight'],
                  fontStyle: 'normal',
                  marginStart: field.asterisk.gap,
                }}
              >
                {field.asterisk.char}
              </Text>
            ) : null}
          </Text>
          <TextInput
            ref={inner}
            id={id}
            aria-label={label}
            {...f.a11y}
            value={value}
            onChangeText={onChangeText}
            onFocus={f.onFocus}
            onBlur={f.onBlur}
            placeholder={placeholder}
            placeholderTextColor={f.c.ink2}
            secureTextEntry={password && !shown}
            // The panel's leaving copy empties every secret input (web: `data-gd-secret`).
            {...(password ? ({ dataSet: { gdSecret: 'true' } } as object) : null)}
            style={inputStyle}
            {...input}
          />
          {password ? <GdPasswordReveal shown={shown} onToggle={reveal} /> : null}
        </View>
      </GdShake>
      <GdFieldMessage id={f.messageId} helper={f.helper} error={f.error} />
    </RnView>
  );
};
