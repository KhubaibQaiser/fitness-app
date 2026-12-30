import { Text, TextInput, View } from 'react-native';
import { GD_FORM } from '@gymos/ui';
import { GdFieldMessage } from '../gd-field/components/gd-field-message/gd-field-message.native';
import { GdShake } from '../gd-shake/gd-shake.native';
import { useGdForwardedRef } from '../use-gd-forwarded-ref';
import { GdCodeCell } from './components/gd-code-cell/gd-code-cell.native';
import type { GdCodeCellsProps } from './gd-code-cells-types';
import { useGdCodeCells } from './use-gd-code-cells';

const { cells, field } = GD_FORM;

/**
 * Native: the six-digit code (shared design.md 9.13): one hidden `TextInput` (`textContentType="oneTimeCode"`,
 * `autoComplete="sms-otp"`, `keyboardType="number-pad"`) over six animated cells. Digits only, the first six, no
 * `maxLength`. Web: `gd-code-cells.tsx`.
 */
export const GdCodeCells = (props: GdCodeCellsProps) => {
  const { id, label = 'Verification code', value, shakeTrigger = 0, inputRef } = props;
  const k = useGdCodeCells(props);
  const inner = useGdForwardedRef(inputRef, `GdCodeCells ${id}`);
  return (
    <View style={{ minWidth: 0 }}>
      <View style={{ paddingTop: cells.topPadding }}>
        <Text
          pointerEvents="none"
          style={[
            k.f.text.label,
            {
              position: 'absolute',
              start: field.labelStart,
              top: cells.labelTop,
              zIndex: 1,
              color: k.f.c.ink2,
            },
          ]}
        >
          {label}
          <Text
            accessibilityElementsHidden
            importantForAccessibility="no"
            style={{ color: k.f.c.flag, fontWeight: '600', marginStart: field.asterisk.gap }}
          >
            {field.asterisk.char}
          </Text>
        </Text>
        <GdShake trigger={shakeTrigger}>
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{ flexDirection: 'row', gap: cells.gap }}
          >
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
          nativeID={id}
          accessibilityLabel={label}
          aria-invalid={k.f.invalid}
          aria-required
          accessibilityHint={k.f.error ?? k.f.helper}
          value={value}
          onChangeText={k.onChangeText}
          onFocus={k.f.onFocus}
          onBlur={k.f.onBlur}
          selection={k.selection}
          textContentType="oneTimeCode"
          autoComplete="sms-otp"
          keyboardType="number-pad"
          {...(props.onSubmitEditing === undefined
            ? {}
            : { onSubmitEditing: props.onSubmitEditing })}
          style={{
            position: 'absolute',
            start: 0,
            end: 0,
            bottom: 0,
            height: cells.height,
            opacity: 0,
            fontSize: k.inputFontSize,
            padding: 0,
          }}
        />
      </View>
      <GdFieldMessage id={k.f.messageId} helper={k.f.helper} error={k.f.error} />
    </View>
  );
};
