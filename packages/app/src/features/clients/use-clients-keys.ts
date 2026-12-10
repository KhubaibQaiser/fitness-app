'use client';

import { useEffect, useRef, type RefObject } from 'react';
import type { GdInputInstance } from '../../glass-deck/gd-field-types';
import { clientsKey, type ClientsKeyEvent } from './clients-keys';

/** The DOM id of row `index`'s wrapper, so an arrow key can move focus from row to row. */
export const clientsRowDomId = (index: number): string => `clients-row-${index}`;

/** The DOM id of the list of rows. */
export const CLIENTS_LIST_ID = 'clients-list';

/** The column's DOM id: inert while a client is open on the phone; the bound of the list's keys beside a page. */
export const CLIENTS_COLUMN_ID = 'clients-column';

/** Whether a key was pressed inside the roster column. */
export const clientsInColumn = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest(`#${CLIENTS_COLUMN_ID}`) !== null;

const FIELDS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

const placeOf = (target: EventTarget | null, search: unknown): ClientsKeyEvent['on'] => {
  if (!(target instanceof HTMLElement) || target === document.body) return 'page';
  if (target === search) return 'search';
  if (FIELDS.has(target.tagName) || target.isContentEditable) return 'field';
  return 'control';
};

type Keys = {
  enabled: boolean;
  /** Act only on keys pressed inside the column (a client's page is open beside it). */
  inColumnOnly: boolean;
  /** Desktop: an arrow always takes focus to the row it moves to, from the search or the page too. */
  focusRows: boolean;
  search: RefObject<GdInputInstance | null>;
  onSearch: () => void;
  /** Moves to the next or previous client, from the focused row when focus is on one; answers the row moved to, or null with no rows. */
  onStep: (by: 1 | -1, fromRow: number | null) => number | null;
  onOpen: () => void;
  onEscape: () => void;
};

/**
 * Web: the roster's keys (design.md 8.2), bound on the document with the guards of `clientsKey`. A key is
 * taken (`preventDefault`) only when it acts. "/" focuses the search and selects its text; an arrow key pressed
 * on a row (on desktop, anywhere) takes focus to the row it moves to.
 */
export const useClientsKeys = (keys: Keys) => {
  const live = useRef(keys);
  live.current = keys;
  const { enabled } = keys;
  useEffect(() => {
    if (!enabled) return undefined;
    const onKey = (e: KeyboardEvent) => {
      const k = live.current;
      if (k.inColumnOnly && !clientsInColumn(e.target)) return;
      const input = k.search.current as unknown as HTMLInputElement | null;
      const on = placeOf(e.target, input);
      const action = clientsKey({
        key: e.key,
        metaKey: e.metaKey,
        ctrlKey: e.ctrlKey,
        altKey: e.altKey,
        isComposing: e.isComposing,
        on,
      });
      if (action === null) return;
      e.preventDefault();
      if (action === 'search') {
        k.onSearch();
        input?.select();
      } else if (action === 'open') k.onOpen();
      else if (action === 'escape') k.onEscape();
      else {
        const row =
          e.target instanceof HTMLElement ? e.target.closest('[id^="clients-row-"]') : null;
        const fromRow = row === null ? null : Number(row.id.slice('clients-row-'.length));
        const to = k.onStep(action === 'next' ? 1 : -1, fromRow);
        if ((fromRow !== null || k.focusRows) && to !== null) {
          // After the list has drawn the row it moved to.
          requestAnimationFrame(() =>
            document
              .getElementById(clientsRowDomId(to))
              ?.querySelector<HTMLElement>('[role="button"]')
              ?.focus({ preventScroll: true }),
          );
        }
      }
    };
    // In the capture phase: react-native-web's TextInput stops a keydown from bubbling out of the search.
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [enabled]);
};
