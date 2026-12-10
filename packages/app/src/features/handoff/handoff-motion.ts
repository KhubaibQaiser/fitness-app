import { cssBezier, GD_BEZIER, gdSpringCurve, gdSpringEasing } from '@gymos/ui';
import { HANDOFF, HANDOFF_FRAME_ATTR } from './handoff-spec';
import { handoffStore } from './handoff-store';

/**
 * Web: the hand-off's own motion (auth design.md 7.9), on Web Animations as the approved script runs it.
 * Every animation is timed from one zero on the document's timeline: its delay is the part's time in the
 * doc's table and its start time is that zero, so a part made a frame or a second later is still on the
 * clock, and no wall-clock time is ever subtracted.
 * Web only: native does not hand off (`authHandsOff`).
 */
const OUT = cssBezier(GD_BEZIER.out);
/** The script's default curve, which the face arrives on (7.9). */
const SCRIPT_OUT = cssBezier(GD_BEZIER.scriptOut);
/** The shared sky's class and its veil's (`sky-web-css.ts`). */
const GD_SKY_CLASS = 'gd-sky';
/** A box on the screen as a fixed element's style; the inline offset is from the side the page starts on. */
const box = (r: DOMRect) => ({
  insetInlineStart: `${document.documentElement.dir === 'rtl' ? document.documentElement.clientWidth - r.right : r.left}px`,
  top: `${r.top}px`,
  width: `${r.width}px`,
  height: `${r.height}px`,
});
const el = (node: unknown, what: string): HTMLElement => {
  if (!(node instanceof HTMLElement)) throw new Error(`hand-off: ${what} is not on the page`);
  return node;
};
/**
 * The hand-off's clock. Its zero is the time of the first frame drawn after the lift: animations made before
 * that frame wait in `early` and get their start time in it; later ones get it as they are made.
 */
let clock: { zero: number | null; early: Animation[] } | null = null;

/** Puts an animation on the hand-off's clock: it starts at the clock's zero plus its own delay. */
export const handoffOnClock = (run: Animation): Animation => {
  if (clock === null) {
    const mine: { zero: number | null; early: Animation[] } = { zero: null, early: [] };
    clock = mine;
    requestAnimationFrame(() => {
      mine.zero = Number(document.timeline.currentTime ?? 0);
      for (const early of mine.early) early.startTime = mine.zero;
      mine.early = [];
      // The store's clock, which the timers read, takes the same zero.
      if (clock === mine) handoffStore.rezero(mine.zero);
    });
  }
  if (clock.zero === null) clock.early.push(run);
  else run.startTime = clock.zero;
  return run;
};

/** The hand-off is over (landed or called off): the next one starts its own clock. */
export const handoffClockEnd = (): void => {
  clock = null;
};

const fadeOut = (node: Element, at: number, ms: number, easing: string) =>
  handoffOnClock(
    node.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: ms,
      easing,
      delay: at,
      fill: 'both',
    }),
  );
/** To whatever opacity the part has at each moment: Today changes it while this runs (a button stops waiting). */
const fadeIn = (node: Element, at: number, ms: number, easing: string) =>
  handoffOnClock(
    node.animate([{ opacity: 0, offset: 0 }], {
      duration: ms,
      easing,
      delay: at,
      fill: 'backwards',
    }),
  );

/** Today's content root: the ancestor of the stage that sits beside Today's sky. */
const todayContent = (stage: HTMLElement): HTMLElement => {
  for (let node = stage; node.parentElement !== null; node = node.parentElement)
    if (node.parentElement.querySelector(`:scope > .${GD_SKY_CLASS}`) !== null) return node;
  throw new Error("hand-off: Today's stage is not beside its sky");
};

/** The panel's sheet of glass: its one child, which carries the blur, the edges and the shadow. */
const glassOf = (panel: HTMLElement): HTMLElement =>
  el(panel.firstElementChild, "the panel's glass");

/** A computed `box-shadow` list split into the shadows cast outside the box and the edges drawn inside it. */
export const handoffSplitShadow = (list: string): { cast: string; edges: string } => {
  const parts = list === 'none' ? [] : list.split(/,(?![^(]*\))/).map((part) => part.trim());
  return {
    cast: parts.filter((part) => !part.includes('inset')).join(', '),
    edges: parts.filter((part) => part.includes('inset')).join(', '),
  };
};

export type HandoffAuthParts = {
  /** The panel, and the box in the layout that holds its place once it is lifted out. */
  panel: unknown;
  seat: unknown;
  form: unknown;
  /** The auth layer: everything in it but the panel fades out under the panel. */
  layer: unknown;
};

/**
 * 0 ms, the auth side: the panel is lifted out of the layer at its box (`position: fixed`), the layer's
 * other parts and the form fade out over 140 ms, and the layer's sky gives way to Today's own under it.
 * Returns the panel's box.
 */
export const handoffLift = (parts: HandoffAuthParts): { from: DOMRect; runs: Animation[] } => {
  const panel = el(parts.panel, 'the panel');
  const seat = el(parts.seat, "the panel's place");
  const layer = el(parts.layer, 'the auth layer');
  const from = panel.getBoundingClientRect();
  const held = seat.getBoundingClientRect();
  Object.assign(seat.style, {
    width: `${held.width}px`,
    height: `${held.height}px`,
    flex: 'none',
  });
  Object.assign(panel.style, {
    position: 'fixed',
    zIndex: String(HANDOFF.zIndex),
    margin: '0',
    ...box(from),
  });
  const lifted = panel.getBoundingClientRect();
  if (Math.abs(lifted.left - from.left) > 0.5 || Math.abs(lifted.top - from.top) > 0.5)
    throw new Error(
      'hand-off: the lifted panel is not at its box (a transformed ancestor holds it)',
    );
  const runs: Animation[] = [];
  // Everything beside the path from the layer down to the panel: the brand, the theme switch.
  for (
    let node: HTMLElement = seat;
    node !== layer;
    node = el(node.parentElement, 'the auth layer')
  )
    for (const beside of Array.from(el(node.parentElement, 'the auth layer').children))
      if (beside === node || !(beside instanceof HTMLElement)) continue;
      else if (beside.classList.contains(GD_SKY_CLASS)) beside.style.visibility = 'hidden';
      else runs.push(fadeOut(beside, 0, HANDOFF.authFadeMs, 'ease'));
  runs.push(fadeOut(el(parts.form, 'the form'), 0, HANDOFF.formFadeMs, 'linear'));
  return { from, runs };
};

/**
 * The panel travels to the card slot's box on the layout spring (492 ms). Its shadow travels with it but is
 * drawn in Today's slot, under Today's buttons as the card's own shadow is (Today prototype), not over them
 * from the auth layer: so at the landing the buttons do not change. `shadow` is that element, to be removed.
 */
export const handoffMove = (
  panelNode: unknown,
  from: DOMRect,
  slotNode: unknown,
): { runs: Animation[]; shadow: HTMLElement | null } => {
  const panel = el(panelNode, 'the panel');
  const slot = el(slotNode, 'the card slot');
  const frames = [box(from), box(slot.getBoundingClientRect())];
  const timing = {
    duration: gdSpringCurve('layout').durationMs,
    easing: gdSpringEasing('layout'),
    fill: 'forwards',
  } as const;
  const runs = [handoffOnClock(panel.animate(frames, timing))];
  const glass = glassOf(panel);
  const look = getComputedStyle(glass);
  const { cast, edges } = handoffSplitShadow(look.boxShadow);
  if (cast === '') return { runs, shadow: null };
  glass.style.boxShadow = edges === '' ? 'none' : edges;
  const shadow = document.createElement('div');
  shadow.setAttribute('aria-hidden', 'true');
  Object.assign(shadow.style, {
    position: 'fixed',
    zIndex: '-1',
    pointerEvents: 'none',
    borderRadius: look.borderRadius,
    boxShadow: cast,
    ...frames[0],
  });
  slot.append(shadow);
  runs.push(handoffOnClock(shadow.animate(frames, timing)));
  return { runs, shadow };
};

/**
 * No card to become (a cleared day, a failed load): the panel fades where it is, from 120 ms, as Today's
 * hero comes in (O200). The glass and what it holds fade, not the panel's own box: opacity on the box would
 * make it the backdrop's root and the glass would stop blurring Today.
 */
export const handoffFade = (panel: unknown): Animation =>
  fadeOut(glassOf(el(panel, 'the panel')), HANDOFF.chrome.at, HANDOFF.fadeMs, 'ease');

/**
 * Landing as the skeleton: Today's own skeleton is on far glass and the panel on mid, so from `dataBy` the
 * panel's glass fades out as Today's skeleton, drawn under it in the same box, fades in, and nothing changes
 * at the landing. The shadow in the slot goes with the glass.
 */
export const handoffToSkeleton = (
  panel: unknown,
  slotNode: unknown,
  shadow: HTMLElement | null,
): Animation[] => {
  const runs = [fadeOut(glassOf(el(panel, 'the panel')), HANDOFF.dataBy, HANDOFF.face.ms, 'ease')];
  for (const child of Array.from(el(slotNode, 'the card slot').children))
    if (child === shadow) runs.push(fadeOut(child, HANDOFF.dataBy, HANDOFF.face.ms, 'ease'));
    else runs.push(fadeIn(child, HANDOFF.dataBy, HANDOFF.face.ms, 'ease'));
  return runs;
};

/**
 * Today's side, under the panel: everything around the stage, and in the stage everything but the card slot
 * (the light, the cleared day's hero), fades in from 120 ms (240 ms `ease`); the stage light comes up over
 * 500 ms `linear`; the phone's top veil returns from auth's height over 390 ms. The navigation keeps its own
 * entrance, put on the same clock; the tokens and the cards behind have theirs.
 */
export const handoffTodayArrive = (
  stageNode: unknown,
  slotNode: unknown,
  authVeilHeight: number,
): Animation[] => {
  const stage = el(stageNode, "Today's stage");
  const content = todayContent(stage);
  const runs: Animation[] = [];
  const chrome = (node: Element) =>
    runs.push(fadeIn(node, HANDOFF.chrome.at, HANDOFF.chrome.ms, 'ease'));
  for (let node: HTMLElement = stage; node !== content; node = el(node.parentElement, 'Today'))
    for (const beside of Array.from(el(node.parentElement, 'Today').children))
      if (beside !== node) chrome(beside);
  for (const inside of Array.from(stage.children)) if (inside !== slotNode) chrome(inside);
  // The light is the stage's first child; each kind's pool comes up from nothing, under the same fade.
  const light = stage.firstElementChild;
  if (light !== null && light.getAttribute('aria-hidden') === 'true')
    for (const pool of Array.from(light.children))
      runs.push(fadeIn(pool, 0, HANDOFF.lightMs, 'linear'));
  const screen = el(content.parentElement, "Today's screen");
  const veil = screen.querySelector(`:scope > .${GD_SKY_CLASS} > .gd-vig`);
  if (veil instanceof HTMLElement && Math.abs(veil.offsetHeight - authVeilHeight) > 0.5)
    runs.push(
      handoffOnClock(
        veil.animate([{ height: `${authVeilHeight}px` }, { height: `${veil.offsetHeight}px` }], {
          duration: HANDOFF.veilMs,
          easing: OUT,
        }),
      ),
    );
  // The navigation's own entrance (120 ms after it mounts, with Today) is made after this frame's layout:
  // once it exists it is put on the hand-off's clock, so it starts 120 ms after the move and not 120 ms after
  // its mount. The navigation is the shell's: everything in the shell's frame beside Today's own branch.
  requestAnimationFrame(() => {
    const frame = screen.closest(`[${HANDOFF_FRAME_ATTR}]`);
    if (frame === null) throw new Error('hand-off: Today is not in the shell frame');
    for (const beside of Array.from(frame.children))
      if (!beside.contains(screen))
        for (const run of beside.getAnimations({ subtree: true })) handoffOnClock(run);
  });
  return runs;
};

/** The auth layer's top veil, measured before its sky gives way. */
export const handoffVeilHeight = (layer: unknown): number => {
  const veil = el(layer, 'the auth layer').querySelector(`.${GD_SKY_CLASS} > .gd-vig`);
  if (!(veil instanceof HTMLElement)) throw new Error('hand-off: the auth layer has no veil');
  return veil.offsetHeight;
};

/**
 * The card's face arrives in the panel: 260 ms on the script's `out`, from 120 ms. It is the real card's
 * picture, not the card: it takes no focus and no input (the phone's turn button is in it).
 */
export const handoffFaceIn = (node: unknown): void => {
  const face = el(node, 'the face');
  face.inert = true;
  handoffOnClock(
    face.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: HANDOFF.face.ms,
      easing: SCRIPT_OUT,
      delay: HANDOFF.face.at,
      fill: 'backwards',
    }),
  );
};

/** A resize lands the hand-off at once: every part jumps to its end. */
export const handoffFinish = (runs: readonly Animation[]): void => {
  for (const run of runs) if (run.playState !== 'finished') run.finish();
};

/**
 * A hand-off called off after the lift: every animation is cancelled and the panel, its glass, its place and
 * the layer's sky go back to what the layout gives them, so the form is where it was.
 */
export const handoffRevert = (
  parts: HandoffAuthParts,
  runs: readonly Animation[],
  shadow: HTMLElement | null,
): void => {
  for (const run of runs) run.cancel();
  shadow?.remove();
  const panel = el(parts.panel, 'the panel');
  for (const key of [
    'position',
    'zIndex',
    'margin',
    'insetInlineStart',
    'top',
    'width',
    'height',
  ] as const)
    panel.style[key] = '';
  glassOf(panel).style.boxShadow = '';
  const seat = el(parts.seat, "the panel's place");
  for (const key of ['width', 'height', 'flex'] as const) seat.style[key] = '';
  const sky = el(parts.layer, 'the auth layer').querySelector(`:scope > .${GD_SKY_CLASS}`);
  if (sky instanceof HTMLElement) sky.style.visibility = '';
};

/** Today under the auth layer: out of the tab and reading order while `held`, and back in when not. */
export const handoffTodayHold = (wrap: unknown, held: boolean): void => {
  const node = el(wrap, "Today's route");
  node.inert = held;
  if (held) node.setAttribute('aria-hidden', 'true');
  else node.removeAttribute('aria-hidden');
};

/**
 * The landing: the auth screen is gone and focus with it. It goes to Today's screen as a whole (Today's doc
 * sets no `tabindex` and names no first focus), so the next Tab enters Today at its first control. Not when
 * something already has focus.
 */
export const handoffFocusToday = (wrap: unknown): void => {
  if (document.activeElement !== null && document.activeElement !== document.body) return;
  const screen = el(wrap, "Today's route").querySelector(`.${GD_SKY_CLASS}`)?.parentElement;
  if (!(screen instanceof HTMLElement)) return;
  screen.tabIndex = -1;
  screen.style.outline = 'none';
  screen.addEventListener(
    'blur',
    () => {
      screen.removeAttribute('tabindex');
      screen.style.outline = '';
    },
    { once: true },
  );
  screen.focus({ preventScroll: true });
};
