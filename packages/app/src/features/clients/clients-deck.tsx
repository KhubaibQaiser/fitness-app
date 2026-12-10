'use client';

import type { ReactNode } from 'react';
import { ClientsScreen } from './clients-screen';
import { useClientsDeck } from './use-clients-deck';

/**
 * Web, the layout of `/clients` and its client pages: the roster stays mounted while a page opens beside it on
 * desktop (client page design.md 3.2, 7.4), so its search, chip, order and scroll survive and nothing refetches.
 * The page keeps one place in the tree, so drawing the roster beside it never remounts it.
 */
export const ClientsDeck = ({ pathname, children }: { pathname: string; children: ReactNode }) => {
  const { deck, openId, roster } = useClientsDeck(pathname);
  if (!deck) return children;
  return (
    <>
      {roster ? <ClientsScreen openId={openId} /> : null}
      {children}
    </>
  );
};
