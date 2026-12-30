'use client';

import { useId, type RefObject } from 'react';
import { View } from 'tamagui';

/**
 * The safety gate's reason (design 6, Safety gate): required, at least 5 characters; its error line keeps its
 * 16 px whether shown or not.
 */
export const PlanDeckReasonField = ({
  value,
  error,
  fieldRef,
  onChange,
}: {
  value: string;
  error: string;
  fieldRef: RefObject<HTMLTextAreaElement | null>;
  onChange: (v: string) => void;
}) => {
  const id = useId();
  return (
    <View className="fx w">
      <label className="fl" htmlFor={id}>
        Reason <i className="req">required</i>
      </label>
      <textarea
        ref={fieldRef}
        id={id}
        className="ta"
        maxLength={500}
        aria-required
        aria-invalid={error !== ''}
        aria-describedby={`${id}-e`}
        placeholder="Cleared by a physician letter dated…"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <p id={`${id}-e`} className="fe" role="alert">
        {error}
      </p>
    </View>
  );
};
