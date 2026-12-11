'use client';

import { useState, type MouseEvent, type ReactNode } from 'react';
import { linkClick } from './client-page-note';

/**
 * A link in a note (the owner's ruling, 2026-12-11): the first click or tap shows the full address beside the
 * label, the second opens it in a new tab, with the scheme checked again at that moment.
 */
export const ClientPageNoteLink = ({ href, children }: { href: string; children: ReactNode }) => {
  const [revealed, setRevealed] = useState(false);
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    const next = linkClick(revealed, href);
    if (next === 'open') return;
    e.preventDefault();
    if (next === 'reveal') setRevealed(true);
  };
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-expanded={revealed}
      title={href}
      onClick={onClick}
    >
      {children}
      {revealed ? <span className="na">{` (${href})`}</span> : null}
    </a>
  );
};
