'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';
import { inboxStep } from './inbox-keys';

const FIELDS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);
const PREFIX = 'inbox-row-';

/**
 * Web: Down and Up move focus from notice row to notice row (design.md 8.2), scrolled into view (the row's
 * `scroll-margin` keeps it clear of the plate and the dock). Bound on the document; a key is taken only when it
 * acts, never in a field.
 */
export const useInboxKeys = (keys: {
  enabled: boolean;
  ids: readonly string[];
  onRow: (id: string) => void;
}) => {
  const live = useRef(keys);
  useLayoutEffect(
    function syncInboxKeyboard() {
      live.current = keys;
    },
    [keys],
  );
  const { enabled } = keys;
  useEffect(
    function bindInboxArrowKeys() {
      if (!enabled) return undefined;
      const onKey = (e: KeyboardEvent) => {
        const t = e.target;
        if (t instanceof HTMLElement && (FIELDS.has(t.tagName) || t.isContentEditable)) return;
        const row = t instanceof HTMLElement ? t.closest(`[id^="${PREFIX}"]`) : null;
        const focused = row === null ? null : row.id.slice(PREFIX.length);
        const to = inboxStep(live.current.ids, focused, e.key, e);
        if (to === null) return;
        e.preventDefault();
        const el = document.getElementById(`${PREFIX}${to}`);
        el?.focus({ preventScroll: true });
        el?.scrollIntoView({ block: 'nearest' });
        live.current.onRow(to);
      };
      document.addEventListener('keydown', onKey, true);
      return () => document.removeEventListener('keydown', onKey, true);
    },
    [enabled],
  );
};
