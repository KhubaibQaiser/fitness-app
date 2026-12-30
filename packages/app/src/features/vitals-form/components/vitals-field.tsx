'use client';

import { View } from 'tamagui';
import { GdField } from '../../../glass-deck/gd-field/gd-field';
import { SPOKEN_UNITS, vitalUnit } from '../../../lib/vital-reading';
import type { VitalsForm } from '../use-vitals-form';
import { lastPlaceholder, VITALS_FIELDS, type VitalsFieldId } from '../vitals-form-fields';

export const VitalsField = ({
  m,
  id,
  lineId,
}: {
  m: VitalsForm;
  id: VitalsFieldId;
  lineId?: string | undefined;
}) => {
  const spec = VITALS_FIELDS[id];
  const unit = vitalUnit(spec, m.units);
  return (
    <View className="f">
      <GdField
        id={`vitals-${id}`}
        label={spec.label}
        value={m.fields.values[id]}
        onChangeText={m.edit(id)}
        placeholder={id === 'weight' ? undefined : lastPlaceholder(id, m.last[id], m.units)}
        unit={{ shown: unit, spoken: `, in ${SPOKEN_UNITS[unit] ?? unit}` }}
        error={m.fields.errors[id]}
        group={lineId === undefined ? undefined : { invalid: false, lineId }}
        inputRef={m.fields.target(id)}
        input={{
          inputMode: spec.whole ? 'numeric' : 'decimal',
          autoComplete: 'off',
          returnKeyType: 'next',
          onSubmitEditing: m.enterFrom(id),
        }}
      />
    </View>
  );
};
