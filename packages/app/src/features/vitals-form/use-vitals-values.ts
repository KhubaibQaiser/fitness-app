'use client';

import { useRef, useState } from 'react';
import { useReducedMotion } from '@gymos/ui';
import type { VitalUnits } from '../../lib/vital-reading';
import {
  EMPTY_VITALS,
  VITALS_FIELDS,
  VITALS_ORDER,
  vitalsProblems,
  type VitalsFieldId,
  type VitalsProblems,
  type VitalsSection,
  type VitalsValues,
} from './vitals-form-fields';

type Target = {
  focus: (options?: FocusOptions) => void;
  scrollIntoView?: (options: ScrollIntoViewOptions) => void;
} | null;

const OPENED_FOCUS_MS = 120;
const OPENED_SCROLL_MS = 260;

export const useVitalsValues = (units: VitalUnits) => {
  const reduced = useReducedMotion();
  const [values, setValues] = useState(EMPTY_VITALS);
  const [errors, setErrors] = useState<VitalsProblems['errors']>({});
  const [open, setOpen] = useState<VitalsSection | null>(null);
  const targets = useRef<Partial<Record<VitalsFieldId, Target>>>({});
  const sections = useRef<Partial<Record<VitalsSection, HTMLElement | null>>>({});

  const goTo = (id: VitalsFieldId, delay: number) =>
    setTimeout(() => {
      const el = targets.current[id];
      el?.focus({ preventScroll: true });
      el?.scrollIntoView?.({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
    }, delay);

  const show = (section: VitalsSection) => {
    setOpen(section);
    setTimeout(
      () =>
        sections.current[section]?.scrollIntoView({
          block: 'nearest',
          behavior: reduced ? 'auto' : 'smooth',
        }),
      OPENED_SCROLL_MS,
    );
  };

  return {
    values,
    errors,
    open,
    edit: (id: VitalsFieldId, text: string) => {
      setValues((v) => ({ ...v, [id]: text }));
      const gone = id === 'sys' || id === 'dia' ? ['sys', 'dia'] : [id];
      setErrors((e) =>
        Object.fromEntries(Object.entries(e).filter(([key]) => !gone.includes(key))),
      );
    },
    restore: (kept: VitalsValues) => {
      setValues(kept);
      const filled = VITALS_ORDER.find(
        (id) => VITALS_FIELDS[id].section !== null && kept[id].trim() !== '',
      );
      if (filled !== undefined) setOpen(VITALS_FIELDS[filled].section);
    },
    toggle: (section: string) => {
      if (section !== 'measure' && section !== 'heart') return;
      if (open === section) setOpen(null);
      else show(section);
    },
    check: (): VitalsProblems => {
      const p = vitalsProblems(values, units);
      setErrors(p.errors);
      if (p.first === null) return p;
      const inside = VITALS_FIELDS[p.first].section;
      const opens = inside ?? (open === null ? (p.sections[0] ?? null) : null);
      const moves = opens !== null && opens !== open;
      if (moves) setOpen(opens);
      goTo(p.first, moves && inside !== null ? OPENED_FOCUS_MS : 0);
      return p;
    },
    goTo,
    next: (id: VitalsFieldId): VitalsFieldId | undefined =>
      VITALS_ORDER.slice(VITALS_ORDER.indexOf(id) + 1).find((other) => {
        const { section } = VITALS_FIELDS[other];
        return section === null || section === open;
      }),
    target: (id: VitalsFieldId) => (el: Target) => {
      targets.current[id] = el;
    },
    section: (id: VitalsSection) => (el: HTMLElement | null) => {
      sections.current[id] = el;
    },
  };
};
