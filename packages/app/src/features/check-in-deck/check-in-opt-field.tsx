'use client';

import { View } from 'tamagui';
import { GdField } from '../../glass-deck/gd-field';
import { checkInFieldUnit, type CheckInFieldId } from './check-in-fields';
import type { CheckInModel } from './use-check-in-screen';

const SPOKEN: Record<string, string> = {
  bpm: 'beats a minute',
  mmHg: 'millimetres of mercury',
  '%': 'percent',
  kg: 'kilograms',
  lb: 'pounds',
  cm: 'centimetres',
  in: 'inches',
};

/** An optional reading (design 5.9): the field well with its unit in the label row and its own error line. */
export const CheckInOptField = ({
  m,
  id,
  label,
}: {
  m: CheckInModel;
  id: CheckInFieldId;
  label: string;
}) => {
  const unit = checkInFieldUnit(id, m.units);
  const whole = id === 'rhr' || id === 'sys' || id === 'dia';
  return (
    <View className="f">
      <GdField
        id={`check-in-${id}`}
        label={label}
        value={m.form.values[id]}
        onChangeText={(t) => m.form.edit(id, t)}
        unit={{ shown: unit, spoken: `, in ${SPOKEN[unit] ?? unit}` }}
        error={m.form.errors[id]}
        inputRef={m.form.target(id)}
        input={{
          inputMode: whole ? 'numeric' : 'decimal',
          autoComplete: 'off',
          returnKeyType: 'next',
          onSubmitEditing: m.enterFrom(id),
        }}
      />
    </View>
  );
};
