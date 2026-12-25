'use client';

import { useRef, useState } from 'react';
import type { GdGoPhase } from '@gymos/ui';
import {
  checkInProblems,
  EMPTY_CHECK_IN_VALUES,
  type CheckInFieldId,
  type CheckInProblems,
  type CheckInSection,
  type CheckInUnits,
  type CheckInValues,
} from './check-in-fields';
import { mayBeSaved, type CheckInFailure } from './check-in-outcomes';
import { useScreenTimeouts } from './use-screen-timeouts';

export type CheckInTry = {
  typed: string;
  checkInId: string | undefined;
  newestBefore: string | undefined;
  isSaved: boolean;
  failure: CheckInFailure;
};

type Focusable = {
  focus: () => void;
  select?: () => void;
  scrollIntoView?: (o: ScrollIntoViewOptions) => void;
} | null;

/** The section's fold takes this long before a field inside it can be scrolled to (shared 9.40, design 4.1). */
const OPEN_MS = 260;

/**
 * The check-in form's state (design.md 5.5 to 5.12): what is typed, the problems a submit marked (each withdrawn
 * as its field is edited), the open section, the primary's phase and a failed save. The form is never disabled:
 * a submit with problems marks them and moves focus to the first (state 4).
 */
export const useCheckInForm = (units: CheckInUnits, reduced: boolean) => {
  const later = useScreenTimeouts();
  const [values, setValues] = useState<CheckInValues>(EMPTY_CHECK_IN_VALUES);
  const [initial, setInitial] = useState<CheckInValues>(EMPTY_CHECK_IN_VALUES);
  const [marked, setMarked] = useState<CheckInProblems | null>(null);
  const [open, setOpen] = useState<CheckInSection | null>(null);
  const [failure, setFailure] = useState<CheckInFailure | null>(null);
  const [unclear, setUnclear] = useState<CheckInFailure | null>(null);
  const [phase, setPhase] = useState<GdGoPhase>('idle');
  const lastTry = useRef<CheckInTry | null>(null);
  const targets = useRef<Partial<Record<CheckInFieldId | 'adherence', Focusable>>>({});

  const withdraw = (id: CheckInFieldId | 'adherence') =>
    setMarked((m) => {
      if (m === null) return m;
      if (id === 'adherence') return { ...m, adherence: undefined };
      // Editing either blood pressure number withdraws both errors (5.9).
      const gone = id === 'sys' || id === 'dia' ? ['sys', 'dia'] : [id];
      const errors = Object.fromEntries(
        Object.entries(m.errors).filter(([key]) => !gone.includes(key)),
      );
      return { ...m, errors };
    });

  const edit = <K extends keyof CheckInValues>(id: K, value: CheckInValues[K]) => {
    if (phase !== 'idle') return;
    setValues((v) => ({ ...v, [id]: value }));
    if (id !== 'notes') withdraw(id);
    // Editing anything after a failed save rolls the primary back to its own words (5.12).
    setFailure(null);
    setUnclear(null);
  };

  /** Fill the form (empty for a new check-in, the saved answers for Edit inputs). */
  const reset = (next: CheckInValues) => {
    setValues(next);
    setInitial(next);
    setMarked(null);
    setFailure(null);
    setUnclear(null);
    lastTry.current = null;
    setPhase('idle');
    setOpen(null);
  };

  const fail = (next: CheckInFailure) => {
    setFailure(next);
    if (mayBeSaved(next)) setUnclear(next);
  };

  const focusFirst = (first: CheckInFieldId | 'adherence', delay: number, isSelected = false) => {
    later(() => {
      const el = targets.current[first];
      el?.focus();
      if (isSelected) el?.select?.();
      el?.scrollIntoView?.({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
    }, delay);
  };

  /** Marks the problems and moves focus to the first; true when the form can be sent. */
  const check = (): CheckInProblems => {
    const p = checkInProblems(values, units);
    if (p.alert === '') {
      setMarked(null);
      return p;
    }
    setMarked(p);
    const required = p.errors.weight === undefined && p.adherence === undefined;
    const opens = p.open !== null && (required || open === null) && p.open !== open;
    if (opens) setOpen(p.open);
    if (p.first !== null) focusFirst(p.first, opens ? OPEN_MS : 0);
    return p;
  };

  return {
    values,
    /** What the form opened with (Edit inputs: the stored answers), so an edit sends only what changed. */
    initial,
    edit,
    reset,
    restore: setValues,
    check,
    dirty: JSON.stringify(values) !== JSON.stringify(initial),
    errors: marked?.errors ?? {},
    adherenceError: marked?.adherence,
    open,
    toggle: (key: string) => setOpen((o) => (o === key ? null : (key as CheckInSection))),
    failure,
    unclear,
    lastTry,
    fail,
    clearFailure: () => setFailure(null),
    phase,
    setPhase,
    focus: (id: CheckInFieldId | 'adherence') => targets.current[id]?.focus(),
    checkWeight: () => focusFirst('weight', 0, true),
    /** For a field or the stops: what focus and scrolling go to. */
    target: (id: CheckInFieldId | 'adherence') => (el: Focusable) => {
      targets.current[id] = el;
    },
  };
};

export type CheckInForm = ReturnType<typeof useCheckInForm>;
