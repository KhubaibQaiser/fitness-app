'use client';

import type { TextInputProps } from 'react-native';
import { View } from 'tamagui';
import { GdIcon } from '@gymos/ui';
import { GdField } from '../../../../../glass-deck/gd-field/gd-field';
import type { GdFieldProps } from '../../../../../glass-deck/gd-field/gd-field-types';
import { useAccountOpen } from '../../use-account-open';

export type AccountPasswordFieldProps = Pick<
  GdFieldProps,
  'id' | 'label' | 'value' | 'onChangeText' | 'error' | 'helper' | 'shakeTrigger' | 'inputRef'
> & {
  answers: number;
  autoComplete: 'current-password' | 'new-password';
  onKeyPress: NonNullable<TextInputProps['onKeyPress']>;
};

export const AccountPasswordField = ({
  error,
  helper,
  answers,
  autoComplete,
  onKeyPress,
  ...field
}: AccountPasswordFieldProps) => {
  const lineId = `${field.id}-m`;
  const line = useAccountOpen<HTMLSpanElement>(error !== undefined, answers);
  return (
    <View>
      <GdField
        {...field}
        required
        password
        group={{ invalid: error !== undefined, lineId }}
        input={{
          autoComplete,
          autoCapitalize: 'none',
          autoCorrect: false,
          spellCheck: false,
          onKeyPress,
        }}
      />
      <span id={lineId} ref={line} className={error === undefined ? 'pwm' : 'pwm bad'}>
        {error === undefined ? (
          helper
        ) : (
          <>
            <span className="ic">
              <GdIcon name="alert" use="kind" color="currentColor" />
            </span>
            <span>{error}</span>
          </>
        )}
      </span>
    </View>
  );
};
