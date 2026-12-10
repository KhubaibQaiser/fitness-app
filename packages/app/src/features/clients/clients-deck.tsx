'use client';

import type { ReactNode } from 'react';
import { ClientPageScreen } from '../client-page/client-page-screen';
import { ClientsScreen } from './clients-screen';
import { useClientsDeck } from './use-clients-deck';

/**
 * Web, the layout of `/clients` and its client pages: the roster stays mounted while a page opens beside it on
 * desktop or over it on the phone (client page design.md 3.2, 7.4), so its search, chip, order and scroll survive
 * and nothing refetches. The deck draws the page itself, in one place in the tree, so a page the browser's Back
 * took can still shrink back into its row on the phone; the route segments draw nothing.
 */
export const ClientsDeck = ({ pathname, children }: { pathname: string; children: ReactNode }) => {
  const { deck, openId, shown, onGone } = useClientsDeck(pathname);
  if (!deck) return children;
  return (
    <>
      <ClientsScreen openId={openId} />
      {shown === null ? null : (
        <ClientPageScreen
          key={shown.id}
          clientId={shown.id}
          section={shown.section}
          gone={openId === null}
          onGone={onGone}
        />
      )}
      {children}
    </>
  );
};
