'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { TamaguiElement } from 'tamagui';
import { useDebouncedValue } from '@gymos/platform';
import { trapTab } from '@gymos/ui';
import { useMe, useRoster } from '../../api';
import { useReadsFailed } from '../../lib/use-reads-failed';
import { askForNewIntake } from '../intake-deck/intake-new-asked';
import { paletteKeyAction } from './palette-key';
import { NEW_CLIENT_OPTION_ID, paletteOptions, type PaletteOption } from './palette-options';
import { readRecentClients, rememberClient } from './recent-clients';
import { oneHrefPerRoute } from './route-map';
import { PALETTE_MEDIA } from './shell-layout';
import { useAppRouter } from './use-app-router';
import { useRoutePrefetch } from './use-route-prefetch';

export type PaletteStatus = 'recent' | 'loading' | 'ready' | 'empty' | 'error';

/**
 * `⌘K` (`Ctrl K` off Apple platforms) and `/` open the palette from 744 px; below it there's none (O71).
 * Closing returns focus to whatever opened it: the search field, or the element focused before the key.
 */
export const usePaletteShortcut = () => {
  const [open, setOpen] = useState(false);
  const [shortcut, setShortcut] = useState('⌘K');
  const opener = useRef<HTMLElement | null>(null);
  const show = () => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setOpen(true);
  };
  const hide = () => {
    setOpen(false);
    opener.current?.focus();
    opener.current = null;
  };
  const toggle = useRef({ show, hide, open });
  useLayoutEffect(function syncPaletteShortcut() {
    toggle.current = { show, hide, open };
  });
  useEffect(() => {
    if (!/Mac|iPhone|iPad/.test(navigator.userAgent)) setShortcut('Ctrl K');
    const onKey = (e: KeyboardEvent) => {
      if (!window.matchMedia(PALETTE_MEDIA).matches) return;
      const { show: openIt, hide: closeIt, open: isOpen } = toggle.current;
      const action = paletteKeyAction(e);
      if (action === null) return;
      e.preventDefault();
      if (action === 'toggle') {
        if (isOpen) closeIt();
        else openIt();
      } else if (!isOpen) openIt();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, []);
  return { open, show, hide, shortcut };
};

/** The palette's query, results (roster search, F7.2), selection and keys (O71). */
export const useCommandPalette = (open: boolean, onClose: () => void) => {
  const router = useAppRouter();
  const listId = useId();
  const dialogId = useId();
  const field = useRef<TamaguiElement>(null);
  const close = useRef(onClose);
  useLayoutEffect(
    function syncPaletteClose() {
      close.current = onClose;
    },
    [onClose],
  );
  const [query, setQuery] = useState('');
  // A modal dialog keeps Tab and Shift Tab inside it while it is open (F6 N5).
  useEffect(() => {
    if (!open) return undefined;
    const onDialogKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.isComposing && !e.defaultPrevented) {
        e.preventDefault();
        close.current();
        return;
      }
      const dialog = document.getElementById(dialogId);
      if (e.key !== 'Tab' || dialog === null) return;
      const next = trapTab(dialog, document.activeElement, e.shiftKey);
      if (next === null) return;
      e.preventDefault();
      next.focus();
    };
    document.addEventListener('keydown', onDialogKey);
    return () => {
      document.removeEventListener('keydown', onDialogKey);
    };
  }, [dialogId, open]);
  const [index, setIndex] = useState(0);
  const userId = useMe().data?.userId;
  const [recent] = useState(() => (userId === undefined ? [] : readRecentClients(userId)));
  const q = useDebouncedValue(query.trim(), 200);
  const roster = useRoster(q ? { q } : {});
  const found = (roster.data?.pages[0]?.items ?? [])
    .slice(0, 6)
    .map(({ id, name }) => ({ id, name }));
  const hasFailed = useReadsFailed(roster);
  const status: PaletteStatus = !q
    ? 'recent'
    : hasFailed
      ? 'error'
      : query.trim() !== q || roster.isPending || roster.isPlaceholderData
        ? 'loading'
        : found.length === 0
          ? 'empty'
          : 'ready';
  const options = paletteOptions(status === 'recent' ? recent : status === 'ready' ? found : []);
  const active = options[Math.min(index, options.length - 1)];
  useRoutePrefetch(oneHrefPerRoute(options.map((option) => option.href)));

  const choose = (option: PaletteOption) => {
    if (option.client && userId !== undefined) rememberClient(userId, option.client);
    if (option.id === NEW_CLIENT_OPTION_ID) askForNewIntake();
    onClose();
    router.push(option.href);
  };
  const onKey = (key: string, preventDefault: () => void) => {
    const step = key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : 0;
    if (step !== 0) {
      preventDefault();
      setIndex((i) => (Math.min(i, options.length - 1) + step + options.length) % options.length);
    } else if (key === 'Enter' && active) {
      preventDefault();
      choose(active);
    }
  };

  return {
    query,
    setQuery: (next: string) => {
      setQuery(next);
      setIndex(0);
    },
    status,
    options,
    activeId: active ? `${listId}-${active.id}` : undefined,
    activeOptionId: active?.id,
    listId,
    dialogId,
    field,
    noMatch: status === 'empty' ? `No clients match “${q}”` : '',
    choose,
    point: (option: PaletteOption) => setIndex(options.indexOf(option)),
    onKey,
    retry: () => {
      field.current?.focus();
      void roster.refetch();
    },
  };
};
