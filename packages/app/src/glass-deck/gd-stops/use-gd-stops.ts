'use client';

import { useRef, type KeyboardEvent, type Ref } from 'react';

const setRef = (ref: Ref<HTMLButtonElement> | undefined, el: HTMLButtonElement | null) => {
  if (typeof ref === 'function') ref(el);
  else if (ref) ref.current = el;
};

export const useGdStops = <Id extends string>(
  ids: readonly Id[],
  value: Id | null,
  onChange: (id: Id) => void,
  entryRef: Ref<HTMLButtonElement> | undefined,
) => {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const found = value === null ? -1 : ids.indexOf(value);
  const at = found < 0 ? null : found;
  const last = ids.length - 1;
  const choose = (i: number) => {
    const id = ids[i];
    if (id === undefined) return;
    onChange(id);
    buttons.current[i]?.focus();
  };
  const destination = (key: string, focused: number): number | null => {
    if (key === 'Home') return 0;
    if (key === 'End') return last;
    const step =
      key === 'ArrowLeft' || key === 'ArrowDown'
        ? -1
        : key === 'ArrowRight' || key === 'ArrowUp'
          ? 1
          : 0;
    if (step === 0) return null;
    return at === null ? focused : Math.min(last, Math.max(0, at + step));
  };
  return {
    at,
    entry: at ?? 0,
    share: at === null || last === 0 ? 0 : at / last,
    choose,
    ref: (i: number) => (el: HTMLButtonElement | null) => {
      buttons.current[i] = el;
      if (i === (at ?? 0)) setRef(entryRef, el);
    },
    onKeyDown: (i: number) => (e: KeyboardEvent<HTMLButtonElement>) => {
      const to = destination(e.key, i);
      if (to === null) return;
      e.preventDefault();
      choose(to);
    },
  };
};
