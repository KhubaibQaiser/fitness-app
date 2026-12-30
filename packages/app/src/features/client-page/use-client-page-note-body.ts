'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { TamaguiElement } from 'tamagui';
import { blockLinkAuxClick, linkClick } from './client-page-note';

const never = () => () => undefined;

/**
 * A note's links (the owner's ruling, 2026-12-11): the first click shows the full address under the note, a
 * second click on the same link opens it in a new tab with the scheme checked again at that moment. `ready` is
 * false while the server renders: the editor library draws only in a browser.
 */
export const useClientPageNoteBody = () => {
  const [revealed, setRevealed] = useState<string | null>(null);
  const ready = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  const box = useRef<TamaguiElement>(null);
  useEffect(
    function blockNoteLinkAuxClick() {
      const el = box.current;
      if (!(el instanceof HTMLElement)) return undefined;
      el.addEventListener('auxclick', blockLinkAuxClick);
      return () => el.removeEventListener('auxclick', blockLinkAuxClick);
    },
    [ready],
  );
  const onLinkPress = ({ url }: { url: string }) => {
    const next = linkClick(revealed === url, url);
    if (next === 'reveal') setRevealed(url);
    else if (next === 'open') window.open(url, '_blank', 'noopener,noreferrer');
  };
  return { revealed, ready, onLinkPress, box };
};
