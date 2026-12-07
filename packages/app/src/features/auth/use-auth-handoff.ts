'use client';

import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import {
  handoffFade,
  handoffFinish,
  handoffLift,
  handoffMove,
  handoffRevert,
  handoffTodayArrive,
  handoffToSkeleton,
  handoffVeilHeight,
} from '../handoff/handoff-motion';
import { HANDOFF, handoffLanding, handoffWait } from '../handoff/handoff-spec';
import { handoffStore } from '../handoff/handoff-store';
import { useHandoff } from '../handoff/use-handoff';
import { getSessionPresence, subscribeSessionPresence } from '../shell/session-presence';

/** The auth layer's class (`auth-frame.tsx`). */
const LAYER = '.gd-auth';
/**
 * The hand-off into Today, from the auth side (auth design.md 7.9, 7.10, O200). When the move starts (Today
 * has drawn and said what it has) the panel is lifted out of the layer and travels to the card slot's box,
 * measured then; with no card to become (a cleared day, a failed load) it fades instead. It lands at 880 ms,
 * at once on a resize, and at once under reduced motion: a cut with everything in place. It has no clock of
 * its own for a route that never comes: the flow gives up 8 s after the hold and calls it off (`callOff`).
 */
export const useAuthHandoff = (
  parts: {
    panel: RefObject<unknown>;
    /** The box in the layout that holds the panel. */
    seat: RefObject<unknown>;
    form: RefObject<unknown>;
  },
  reduced: boolean,
  on: {
    /** Drops the password and the code from the screen's state. */
    forget: () => void;
    /** Opens the form again on sign in with the trouble notice. */
    reopen: () => void;
  },
) => {
  const h = useHandoff();
  const flying = h.phase === 'flying';
  const landing = h.today === null ? null : handoffLanding(h.today.state);
  const runs = useRef<Animation[]>([]);
  const lifted = useRef(false);

  const partsNow = () => {
    const panel = parts.panel.current;
    return {
      panel,
      seat: parts.seat.current,
      form: parts.form.current,
      layer: panel instanceof HTMLElement ? panel.closest(LAYER) : null,
    };
  };
  /**
   * Called off: the route change failed or never came (the flow's one clock, `AUTH.leaveGiveUpMs`), or the
   * session went. A lifted panel goes back to its place and what was typed in secret is dropped; the flow,
   * or `reopen`, then opens the form again.
   */
  const callOff = () => {
    if (lifted.current) handoffRevert(partsNow(), runs.current);
    lifted.current = false;
    runs.current = [];
    handoffStore.cancel();
    on.forget();
  };
  const latest = useRef({ callOff, reopen: on.reopen });
  latest.current = { callOff, reopen: on.reopen };
  // A 401 during the hand-off clears the session and sends the coach to sign in: the form must be usable there.
  useEffect(
    () =>
      subscribeSessionPresence(() => {
        if (getSessionPresence() || handoffStore.get().phase === 'idle') return;
        latest.current.callOff();
        latest.current.reopen();
      }),
    [],
  );

  useLayoutEffect(() => {
    if (!flying) return undefined;
    if (reduced) {
      on.forget();
      handoffStore.land();
      return undefined;
    }
    // Once the form has faded out of the panel, the password and the code leave the state and the inputs.
    const forget = setTimeout(on.forget, HANDOFF.formFadeMs);
    const today = handoffStore.get().today;
    const now = partsNow();
    const { panel } = now;
    const veil = handoffVeilHeight(now.layer);
    const lift = handoffLift(now);
    lifted.current = true;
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
      clearTimeout(forget);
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
    callOff,
  };
};
