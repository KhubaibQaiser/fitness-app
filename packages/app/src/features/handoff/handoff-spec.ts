/**
 * The hand-off from sign-in into Today (auth design.md 7.9): the panel becomes Today's first card. Every
 * time is in ms from the hand-off's start; `handoff-spec.test.ts` checks them against the doc's table.
 */
export const HANDOFF = {
  /** The panel above Today while it travels. */
  zIndex: 6,
  /** 0 ms: the auth layer and the form leave; the stage light comes up; the phone's veil returns to 260 px. */
  authFadeMs: 140,
  formFadeMs: 140,
  lightMs: 500,
  veilMs: 390,
  /** 120 ms: Today's title, tabs, ring, token row and buttons. */
  chrome: { at: 120, ms: 240 },
  /** 120 ms: the card's face in the panel, on `out`. */
  face: { at: 120, ms: 260 },
  /** 160 ms: the tokens, 28 ms apart (the step is Today's own). */
  tokensAt: 160,
  /** 200 ms: the face becomes the front card, so its chart wipes in (Today 5.4). */
  chartAt: 200,
  /** The cards behind rise from under the top card: two back first, then one back. */
  backAt: { 2: 412, 1: 482 },
  /** The real card takes over and the panel is hidden. */
  landAt: 880,
  /**
   * The deck must be dealt by here to land as the card: the face then has its 260 ms before the landing,
   * with 20 ms for the frame that deals it. Data arriving later lands as the skeleton (O200).
   */
  dataBy: 600,
  /** After landing as the skeleton it is kept at least as long as Today's own (Today 4.1). */
  skeletonMinMs: 400,
  /** A cleared day or a failed load has no card to become: the panel fades (O200), over the move time. */
  fadeMs: 240,
} as const;

/** What Today has when asked: a card to become, nothing yet, or no card at all (cleared day, error, empty filter). */
export type HandoffTodayState = 'card' | 'waiting' | 'none';
export type HandoffLanding = 'card' | 'skeleton' | 'fade';

/** The landing rule (O200): the real first card if it is there, Today's skeleton if not, a fade with no card. */
export const handoffLanding = (state: HandoffTodayState): HandoffLanding =>
  state === 'card' ? 'card' : state === 'waiting' ? 'skeleton' : 'fade';

/** Data that arrives after `dataBy` is held until the skeleton has landed and had its time. */
export const handoffDataLate = (elapsedMs: number): boolean => elapsedMs > HANDOFF.dataBy;

/** How long a part still waits when the hand-off started `elapsedMs` ago: never negative, so a late part starts at once. */
export const handoffWait = (at: number, elapsedMs: number): number => Math.max(0, at - elapsedMs);

/** When the card at `depth` rises from under the top card, or null for a card that does not (the top, the hidden fourth). */
export const handoffBackAt = (depth: number): number | null =>
  depth === 1 || depth === 2 ? HANDOFF.backAt[depth] : null;

/**
 * What follows a hand-off that is called off or interrupted. The session is gone (a 401 sent the coach to sign
 * in, or the route change failed and the hint was cleared): the form opens again on sign in with the trouble
 * notice. The session is on and the route is a public one again (Back during the move): on to Today. The
 * session is on and the route is Today's: nothing, the route shows itself.
 */
export const handoffCalledOff = (now: {
  session: boolean;
  onPublic: boolean;
}): 'reopen' | 'home' | 'none' => (!now.session ? 'reopen' : now.onPublic ? 'home' : 'none');

/**
 * Today under the auth layer takes no input and is hidden from assistive technology for as long as a hand-off
 * is open: while it arrives and flies, and during the hold when it is already drawn (reduced motion).
 */
export const handoffTodayInert = (phase: 'idle' | 'pending' | 'arriving' | 'flying'): boolean =>
  phase !== 'idle';

/** Today may draw during the hold only under reduced motion, where it must be in place, entrance over, at the cut (7.10). */
export const handoffTodayDraws = (
  phase: 'idle' | 'pending' | 'arriving' | 'flying',
  reduced: boolean,
): boolean => phase !== 'pending' || reduced;

/** Today's line for the live region when the move starts (7.9), with the real count. */
export const handoffTodayLine = (clients: number): string =>
  `Today. ${clients} ${clients === 1 ? 'client needs' : 'clients need'} you.`;

/** Marks the shell's frame in the DOM: the hand-off times the navigation's entrance inside it (7.9). */
export const HANDOFF_FRAME_ATTR = 'data-gd-shell-frame';
