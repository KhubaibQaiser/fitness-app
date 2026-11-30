'use client';

import { useEffect, useId, useState } from 'react';
import { useRouter } from 'solito/navigation';
import { useDebouncedValue } from '@gymos/platform';
import { useRoster } from '../../api';
import { paletteOptions, type PaletteOption } from './palette-options';
import { readRecentClients, rememberClient } from './recent-clients';
import { PALETTE_MEDIA } from './shell-layout';

export type PaletteStatus = 'recent' | 'loading' | 'ready' | 'empty' | 'error';

const isEditable = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

/** `⌘K` (`Ctrl K` off Apple platforms) and `/` open the palette from 744 px; below it there's none (O71). */
export const usePaletteShortcut = () => {
  const [open, setOpen] = useState(false);
  const [shortcut, setShortcut] = useState('⌘K');
  useEffect(() => {
    if (!/Mac|iPhone|iPad/.test(navigator.userAgent)) setShortcut('Ctrl K');
    const onKey = (e: KeyboardEvent) => {
      if (!window.matchMedia(PALETTE_MEDIA).matches) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((was) => !was);
      } else if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !isEditable(e.target)) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, []);
  return { open, show: () => setOpen(true), hide: () => setOpen(false), shortcut };
};

/** The palette's query, results (roster search, F7.2), selection and keys (O71). */
export const useCommandPalette = (onClose: () => void) => {
  const router = useRouter();
  const listId = useId();
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const [recent] = useState(readRecentClients);
  const q = useDebouncedValue(query.trim(), 200);
  const roster = useRoster(q ? { q } : {});
  const found = (roster.data?.pages[0]?.items ?? [])
    .slice(0, 6)
    .map(({ id, name }) => ({ id, name }));
  const status: PaletteStatus = !q
    ? 'recent'
    : roster.isError
      ? 'error'
      : query.trim() !== q || roster.isPending || roster.isPlaceholderData
        ? 'loading'
        : found.length === 0
          ? 'empty'
          : 'ready';
  const options = paletteOptions(status === 'recent' ? recent : status === 'ready' ? found : []);
  const active = options[Math.min(index, options.length - 1)];

  const choose = (option: PaletteOption) => {
    if (option.client) rememberClient(option.client);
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
    } else if (key === 'Escape') {
      preventDefault();
      onClose();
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
    choose,
    onKey,
    retry: () => void roster.refetch(),
  };
};
