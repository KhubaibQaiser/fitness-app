'use client';

import { Text, View } from 'react-native';
import { GD_FORM, GdIcon, gdLine } from '@gymos/ui';
import { gdText } from '../../../gd-text';
import { useGdErrorArrive } from '../../../use-gd-error-arrive';
import { useGdFormColors } from '../../../use-gd-form-colors';
import type { GdFieldMessageProps } from '../../gd-field-types';

/**
 * Web: the line under a well (9.11): the helper line, or, replacing it in the same place, the error with its
 * 16 px `warn` icon. The error fades in and drops from -4 px over 240 ms; it leaves with no animation. Nothing
 * is drawn, and no space taken, when there is neither. Native: `.native.tsx`.
 */
export const GdFieldMessage = ({
  id,
  helper: helperProp,
  error: errorProp,
}: GdFieldMessageProps) => {
  const { c } = useGdFormColors();
  const helper = gdLine(helperProp);
  const error = gdLine(errorProp);
  const arrive = useGdErrorArrive(error !== undefined);
  if (error !== undefined)
    return (
      <View
        id={id}
        ref={arrive}
        style={{
          flexDirection: 'row',
          alignItems: 'flex-start',
          gap: GD_FORM.field.error.gap,
          paddingTop: GD_FORM.field.helperPadding.top,
          paddingHorizontal: GD_FORM.field.helperPadding.horizontal,
        }}
      >
        <View style={{ marginTop: GD_FORM.field.error.iconTop }}>
          <GdIcon name="warn" use="kind" color={c.flag} />
        </View>
        <Text style={[gdText('fieldError', 'phone'), { color: c.flag, flex: 1 }]}>{error}</Text>
      </View>
    );
  if (helper === undefined) return null;
  return (
    <Text
      id={id}
      style={[
        gdText('fieldHelper', 'phone'),
        {
          color: c.ink2,
          paddingTop: GD_FORM.field.helperPadding.top,
          paddingHorizontal: GD_FORM.field.helperPadding.horizontal,
        },
      ]}
    >
      {helper}
    </Text>
  );
};
