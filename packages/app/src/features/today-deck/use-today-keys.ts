'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';

export type TodayKeys = {
  enabled: boolean;
  scroll: ((by: number) => void) | null;
  act: () => void;
  skip: () => void;
  back: () => void;
};

const SCROLL_STEP = 40;

/** True when a key press belongs to a field or a modified shortcut, not to the deck. */
export const ignoredKey = (e: Pick<KeyboardEvent, 'altKey' | 'ctrlKey' | 'metaKey' | 'target'>) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return true;
  const t = e.target;
  if (t === null) return false;
  return (
    ('isContentEditable' in t && t.isContentEditable === true) ||
    ('tagName' in t &&
      typeof t.tagName === 'string' &&
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))
  );
};

/**
 * The deck's keys (design.md 6.2): Right arrow or Enter takes the action, Up skips, Down steps back.
 * Enter on a focused button stays that button's.
 */
export const useTodayKeys = (keys: TodayKeys) => {
  const live = useRef(keys);
  useLayoutEffect(
    function syncTodayKeyboard() {
      live.current = keys;
    },
    [keys],
  );
  useEffect(function subscribeTodayKeyboard() {
    const down = (e: KeyboardEvent) => {
      const k = live.current;
      if (!k.enabled || ignoredKey(e)) return;
      const t = e.target;
      const onButton = t instanceof Element && t.closest('button,a,[role=button]') !== null;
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
