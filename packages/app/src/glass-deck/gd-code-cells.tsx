'use client';

import { View as RnView, Text, TextInput, type TextStyle } from 'react-native';
import { View } from 'tamagui';
import { GD_FORM, GD_FORM_STYLE_HREF, gdFormWebCss } from '@gymos/ui';
import { GdCodeCell } from './gd-code-cell';
import type { GdCodeCellsProps } from './gd-code-cells-types';
import { GdFieldMessage } from './gd-field-message';
import { GdShake } from './gd-shake';
import { useGdCodeCells } from './use-gd-code-cells';
import { useGdCodePattern } from './use-gd-code-pattern';
import { useGdForwardedRef } from './use-gd-forwarded-ref';

const { cells, field } = GD_FORM;

/**
 * Web: a six-digit code, drawn as six small wells over one real input, so a paste or the keyboard's code
 * suggestion fills them all (shared design.md 9.13). The input is invisible, numeric, `one-time-code`, with no
 * `maxLength`; every change keeps digits only and the first six. The cells are hidden from assistive technology.
 * Native: `.native.tsx`.
 */
export const GdCodeCells = (props: GdCodeCellsProps) => {
  const { id, label = 'Verification code', value, shakeTrigger = 0, inputRef } = props;
  const k = useGdCodeCells(props);
  const inner = useGdForwardedRef(inputRef, `GdCodeCells ${id}`);
  useGdCodePattern(inner);
  return (
    <RnView style={{ minWidth: 0 }}>
      <style href={GD_FORM_STYLE_HREF} precedence="default">
        {gdFormWebCss()}
      </style>
      <View style={{ position: 'relative', paddingTop: cells.topPadding }}>
        <Text
          style={[
            k.f.text.label,
            {
              position: 'absolute',
              start: field.labelStart,
              top: cells.labelTop,
              zIndex: 1,
              color: k.f.c.ink2,
              pointerEvents: 'none',
            } as unknown as TextStyle,
          ]}
        >
          {label}
          <Text
            aria-hidden
            style={{
              color: k.f.c.flag,
              fontWeight: String(field.asterisk.weight) as TextStyle['fontWeight'],
              marginStart: field.asterisk.gap,
            }}
          >
            {field.asterisk.char}
          </Text>
        </Text>
        <GdShake trigger={shakeTrigger}>
          <View aria-hidden style={{ flexDirection: 'row', gap: cells.gap }}>
            {k.cells.map((cell, i) => (
              <GdCodeCell
                key={i}
                cell={cell}
                focused={k.f.focused}
                edge={k.f.edge}
                arrive={k.arrive}
                delayMs={k.delays[i] ?? 0}
              />
            ))}
          </View>
        </GdShake>
        <TextInput
          ref={inner}
          id={id}
          aria-label={label}
          {...k.f.a11y}
          value={value}
          onChangeText={k.onChangeText}
          onFocus={k.f.onFocus}
          onBlur={k.f.onBlur}
          selection={k.selection}
          // The panel's leaving copy empties every secret input (web: `data-gd-secret`).
          {...({ dataSet: { gdSecret: 'true' } } as object)}
          inputMode={cells.input.inputMode}
          {...(props.onSubmitEditing === undefined
            ? {}
            : { onSubmitEditing: props.onSubmitEditing })}
          autoComplete={cells.input.autoComplete}
          style={
            {
              position: 'absolute',
              start: 0,
              end: 0,
              bottom: 0,
              width: '100%',
              height: cells.height,
              opacity: 0,
              fontSize: k.inputFontSize,
              padding: 0,
              borderWidth: 0,
            } as unknown as TextStyle
          }
        />
      </View>
      <GdFieldMessage id={k.f.messageId} helper={k.f.helper} error={k.f.error} />
    </RnView>
  );
};
