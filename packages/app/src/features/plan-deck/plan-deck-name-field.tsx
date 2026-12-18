'use client';

import { useId } from 'react';
import { View } from 'tamagui';

/**
 * The plan name before generation (design 6, No plan; 5.10's bordered field, O346 item 7): at most 50 characters,
 * optional; Enter generates.
 */
export const PlanDeckNameField = ({
  value,
  onChange,
  onSubmit,
}: {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
}) => {
  const id = useId();
  return (
    <View className="fx">
      <label className="fl" htmlFor={id}>
        Plan name
      </label>
      <input
        id={id}
        className="fld"
        maxLength={50}
        placeholder="Version 1"
        autoComplete="off"
        aria-describedby={`${id}-h`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          // Enter that confirms an IME candidate is not a submit.
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) onSubmit();
        }}
      />
      <p id={`${id}-h`} className="fh">
        Optional. Three meals and a snack to start; add or remove snacks in the draft.
      </p>
    </View>
  );
};
