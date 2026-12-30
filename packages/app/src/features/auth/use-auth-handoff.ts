'use client';

import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import {
  handoffClockEnd,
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
    /** Speaks a line in the screen's polite region. */
    say: (text: string) => void;
  },
) => {
  const h = useHandoff();
  const flying = h.phase === 'flying';
  const landing = h.today === null ? null : handoffLanding(h.today.state);
  const runs = useRef<Animation[]>([]);
  const lifted = useRef(false);
  const shadow = useRef<HTMLElement | null>(null);
  const said = useRef(false);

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
    if (lifted.current) handoffRevert(partsNow(), runs.current, shadow.current);
    lifted.current = false;
    shadow.current = null;
    handoffClockEnd();
    runs.current = [];
    handoffStore.cancel();
    on.forget();
  };
  const latest = useRef({ callOff, reopen: on.reopen });
  useLayoutEffect(function syncHandoffCallbacks() {
    latest.current = { callOff, reopen: on.reopen };
  });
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
    if (today !== null && today.slot !== null) {
      const move = handoffMove(panel, lift.from, today.slot);
      shadow.current = move.shadow;
      runs.current.push(...move.runs);
    }
    if (today !== null && today.stage !== null)
      runs.current.push(...handoffTodayArrive(today.stage, today.slot, veil));
    // Still no data when it is too late to become the card: Today draws its skeleton (the effect below).
    const decide = setTimeout(
      handoffStore.setLate,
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
      // The landing: the shadow drawn in Today's slot goes with the panel.
      shadow.current?.remove();
      shadow.current = null;
      handoffClockEnd();
    };
    // Once per hand-off; the refs are read when it starts.
  }, [flying, reduced]);

  // Too late for the card, and Today has drawn its skeleton in the slot (this effect runs after Today's, in
  // the same commit): the panel's glass gives way to it.
  useLayoutEffect(() => {
    const now = handoffStore.get();
    if (!flying || reduced || !h.late || now.today === null) return;
    if (handoffLanding(now.today.state) !== 'skeleton' || now.today.slot === null) return;
    runs.current.push(...handoffToSkeleton(parts.panel.current, now.today.slot, shadow.current));
    // The refs are read when the fade starts.
  }, [flying, reduced, h.late]);

  useLayoutEffect(() => {
    if (!flying || reduced || landing !== 'fade') return;
    const fade = handoffFade(parts.panel.current);
    fade.onfinish = handoffStore.land;
    runs.current.push(fade);
    // The panel's ref is read when the fade starts.
  }, [flying, reduced, landing]);

  // Today's line, when the move starts or as soon as Today knows who needs the coach: once (7.9).
  const line = flying ? (h.today?.line ?? null) : null;
  useEffect(() => {
    if (!flying) said.current = false;
    if (line === null || said.current) return;
    said.current = true;
    on.say(line);
    // `on` is made anew each render; the line is said once per hand-off.
  }, [flying, line]);

  // The screen gone with a hand-off still open (a fault unmounted it): Today must not wait for it.
  useEffect(() => handoffStore.cancel, []);

  return {
    /** Today's route is mounted under the screen, from the answer until the landing. */
    over: h.phase !== 'idle',
    flying,
    callOff,
  };
};
