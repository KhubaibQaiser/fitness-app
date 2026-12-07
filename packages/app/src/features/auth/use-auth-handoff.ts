'use client';

import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import {
  handoffFade,
  handoffFinish,
  handoffLift,
  handoffMove,
  handoffTodayArrive,
  handoffToSkeleton,
  handoffVeilHeight,
} from '../handoff/handoff-motion';
import { HANDOFF, handoffLanding, handoffWait } from '../handoff/handoff-spec';
import { handoffStore } from '../handoff/handoff-store';
import { useHandoff } from '../handoff/use-handoff';

/** The auth layer's class (`auth-frame.tsx`). */
const LAYER = '.gd-auth';
/** Longer than any route change that will still arrive. */
const STUCK_MS = 10_000;

/**
 * The hand-off into Today, from the auth side (auth design.md 7.9, 7.10, O200). When the move starts (Today
 * has drawn and said what it has) the panel is lifted out of the layer and travels to the card slot's box,
 * measured then; with no card to become (a cleared day, a failed load) it fades instead. It lands at 880 ms,
 * at once on a resize, and at once under reduced motion: a cut with everything in place.
 */
export const useAuthHandoff = (
  parts: {
    panel: RefObject<unknown>;
    /** The box in the layout that holds the panel. */
    seat: RefObject<unknown>;
    form: RefObject<unknown>;
  },
  reduced: boolean,
) => {
  const h = useHandoff();
  const flying = h.phase === 'flying';
  const waiting = h.phase === 'pending' || h.phase === 'arriving';
  const landing = h.today === null ? null : handoffLanding(h.today.state);
  const runs = useRef<Animation[]>([]);

  // Today's route never mounted, or never drew: the hand-off is called off, and the route shows what it has.
  useEffect(() => {
    if (!waiting) return undefined;
    const timer = setTimeout(() => {
      console.error('[auth.handoff] Today did not arrive', {
        operation: 'auth.handoff',
        waitedMs: STUCK_MS,
      });
      handoffStore.cancel();
    }, STUCK_MS);
    return () => clearTimeout(timer);
  }, [waiting]);

  useLayoutEffect(() => {
    if (!flying) return undefined;
    if (reduced) {
      handoffStore.land();
      return undefined;
    }
    const today = handoffStore.get().today;
    const panel = parts.panel.current;
    const layer = panel instanceof HTMLElement ? panel.closest(LAYER) : null;
    const veil = handoffVeilHeight(layer);
    const lift = handoffLift({ panel, seat: parts.seat.current, form: parts.form.current, layer });
    runs.current.push(...lift.runs);
    if (today !== null && today.slot !== null)
      runs.current.push(handoffMove(panel, lift.from, today.slot));
    if (today !== null && today.stage !== null)
      runs.current.push(...handoffTodayArrive(today.stage, veil, handoffStore.elapsed()));
    // Still no data when it is too late to become the card: the panel gives way to Today's skeleton.
    const decide = setTimeout(
      () => {
        const state = handoffStore.get().today?.state;
        if (state !== undefined && handoffLanding(state) === 'skeleton')
          runs.current.push(handoffToSkeleton(panel));
      },
      handoffWait(HANDOFF.dataBy, handoffStore.elapsed()),
    );
    const land = setTimeout(handoffStore.land, handoffWait(HANDOFF.landAt, handoffStore.elapsed()));
    // A resize lands it at once: every part jumps to its end, the real card has the box.
    const onResize = () => {
      handoffFinish(runs.current);
      handoffStore.land();
    };
    window.addEventListener('resize', onResize);
    return () => {
      clearTimeout(decide);
      clearTimeout(land);
      window.removeEventListener('resize', onResize);
    };
    // Once per hand-off; the refs are read when it starts.
  }, [flying, reduced]);

  useLayoutEffect(() => {
    if (!flying || reduced || landing !== 'fade') return;
    const fade = handoffFade(parts.panel.current);
    fade.onfinish = handoffStore.land;
    runs.current.push(fade);
    // The panel's ref is read when the fade starts.
  }, [flying, reduced, landing]);

  // The screen gone with a hand-off still open (a fault unmounted it): Today must not wait for it.
  useEffect(() => handoffStore.cancel, []);

  return {
    /** Today's route is mounted under the screen, from the answer until the landing. */
    over: h.phase !== 'idle',
    flying,
  };
};
