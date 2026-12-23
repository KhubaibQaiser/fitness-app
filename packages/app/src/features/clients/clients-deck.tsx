'use client';

import { ClientOnly } from '../../components/client-only';
import { ClientPageScreen } from '../client-page/client-page-screen';
import { DietaryForm } from '../dietary-deck/dietary-form';
import { GoalForm } from '../goal-deck/goal-form';
import { VitalsForm } from '../vitals-form/vitals-form';
import { ClientsScreen } from './clients-screen';
import { useClientsDeck } from './use-clients-deck';

/**
 * Web, the layout of `/clients` and its client pages: the roster stays mounted while a page opens beside it on
 * desktop or over it on the phone (client page design.md 3.2, 7.4), so its search, chip, order and scroll survive
 * and nothing refetches. The deck draws the page itself, in one place in the tree, so a page the browser's Back
 * took can still shrink back into its row on the phone; the route segments draw nothing. It sits beside the
 * layout's pages, not around them (ADR-0028 O364), and draws nothing off the deck's addresses.
 */
export const ClientsDeck = ({ pathname }: { pathname: string }) => {
  const { deck, openId, form, direct, shown, onGone } = useClientsDeck(pathname);
  if (!deck) return null;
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
          covered={form !== null}
        />
      )}
      {form === 'vitals' && openId !== null ? (
        <ClientOnly key={`vitals-${openId}`} fallback={null}>
          <VitalsForm clientId={openId} direct={direct} />
        </ClientOnly>
      ) : null}
      {form === 'goal' && openId !== null ? (
        <ClientOnly key={`goal-${openId}`} fallback={null}>
          <GoalForm clientId={openId} direct={direct} />
        </ClientOnly>
      ) : null}
      {form === 'dietary' && openId !== null ? (
        <ClientOnly key={`dietary-${openId}`} fallback={null}>
          <DietaryForm clientId={openId} direct={direct} />
        </ClientOnly>
      ) : null}
    </>
  );
};
