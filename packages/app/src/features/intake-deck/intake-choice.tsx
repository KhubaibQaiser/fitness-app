'use client';

import type { KeyboardEvent } from 'react';
import { useIntakeThumb } from './use-intake-thumb';

export type IntakeChoiceOption<T extends string> = { id: T; label: string };

/**
 * A choice with nothing chosen (design 5.6): the section control in a pane (shared 9.23) with equal buttons, as a
 * `radiogroup` (14.2 item 11), one radio in the tab order, the arrow keys moving the choice. A required choice left
 * empty takes the fine `flag` edge.
 */
export const IntakeChoice = <T extends string>({
  name,
  options,
  value,
  onChange,
  required = false,
  invalid = false,
  describedBy,
  firstRef,
}: {
  name: string;
  options: readonly IntakeChoiceOption<T>[];
  value: T | null;
  onChange: (id: T) => void;
  required?: boolean;
  invalid?: boolean;
  describedBy?: string;
  firstRef?: (el: HTMLButtonElement | null) => void;
}) => {
  const at = options.findIndex((o) => o.id === value);
  const index = at < 0 ? null : at;
  const thumb = useIntakeThumb(index, options.map((o) => o.label).join('|'));
  const onKey = (i: number) => (e: KeyboardEvent<HTMLButtonElement>) => {
    const step =
      e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? 1
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
          ? -1
          : 0;
    if (step === 0) return;
    e.preventDefault();
    const to = (i + step + options.length) % options.length;
    const next = options[to];
    if (next === undefined) return;
    onChange(next.id);
    const group = e.currentTarget.parentElement;
    group?.querySelectorAll('button')[to]?.focus();
  };
  return (
    <span
      ref={thumb.track}
      role="radiogroup"
      aria-label={name}
      aria-required={required || undefined}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      className={invalid ? 'seg ch secs bad' : 'seg ch secs'}
    >
      <span className="thumb" style={thumb.style} aria-hidden />
      {options.map((o, i) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          data-press=""
          aria-checked={o.id === value}
          tabIndex={i === (index ?? 0) ? 0 : -1}
          ref={i === 0 ? firstRef : undefined}
          onClick={() => onChange(o.id)}
          onKeyDown={onKey(i)}
        >
          {o.label}
        </button>
      ))}
    </span>
  );
};
