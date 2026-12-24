'use client';

import { useEffect, useRef } from 'react';

export type TodayKeys = {
  enabled: boolean;
  scroll: ((by: number) => void) | null;
  act: () => void;
  skip: () => void;
  back: () => void;
};

const SCROLL_STEP = 40;

type KeyTarget = {
  tagName?: string;
  isContentEditable?: boolean;
  closest?: (s: string) => unknown;
};

/** True when a key press belongs to a field or a modified shortcut, not to the deck. */
export const ignoredKey = (e: Pick<KeyboardEvent, 'altKey' | 'ctrlKey' | 'metaKey' | 'target'>) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return true;
  const t = e.target as KeyTarget | null;
  if (t === null) return false;
  return t.isContentEditable === true || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName ?? '');
};

/**
 * The deck's keys (design.md 6.2): Right arrow or Enter takes the action, Up skips, Down steps back;
 * where the screen scrolls (3.6), Up and Down scroll it.
 * Enter on a focused button stays that button's.
 */
export const useTodayKeys = (keys: TodayKeys) => {
  const live = useRef(keys);
  live.current = keys;
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = live.current;
      if (!k.enabled || ignoredKey(e)) return;
      const t = e.target as KeyTarget | null;
      const onButton =
        typeof t?.closest === 'function' && t.closest('button,a,[role=button]') !== null;
      if (e.key === 'ArrowRight' || (e.key === 'Enter' && !onButton)) k.act();
      else if (k.scroll !== null && e.key === 'ArrowUp') k.scroll(-SCROLL_STEP);
      else if (k.scroll !== null && e.key === 'ArrowDown') k.scroll(SCROLL_STEP);
      else if (e.key === 'ArrowUp') k.skip();
      else if (e.key === 'ArrowDown') k.back();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, []);
};
