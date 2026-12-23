'use client';

import { GdField } from '../../glass-deck/gd-field';
import type { IntakeFieldId } from './intake-validate';
import type { IntakeModel } from './use-intake-screen';

/**
 * A field well (shared 9.11) wired to the intake: its value, its error, the unit in its label row (9.36) and the
 * control the screen focuses when it fails. Leaving the field is when a draft will save (O437).
 */
export const IntakeField = ({
  m,
  id,
  error,
  label,
  value,
  onChange,
  required = false,
  unit,
  placeholder,
  helper,
  group,
  input,
}: {
  m: IntakeModel;
  id: string;
  error: IntakeFieldId | null;
  label: string;
  value: string;
  onChange: (text: string) => void;
  required?: boolean;
  unit?: string | undefined;
  placeholder?: string;
  helper?: string;
  group?: { invalid: boolean; lineId: string };
  input?: Parameters<typeof GdField>[0]['input'];
}) => (
  <GdField
    id={id}
    label={label}
    value={value}
    onChangeText={onChange}
    required={required}
    placeholder={placeholder}
    helper={helper}
    error={error === null ? undefined : m.errors[error]}
    unit={unit === undefined ? undefined : { shown: unit, spoken: `, in ${unit}` }}
    group={group}
    {...(error === null ? {} : { inputRef: m.target(error) })}
    input={{ ...input, onSubmitEditing: m.next }}
  />
);
