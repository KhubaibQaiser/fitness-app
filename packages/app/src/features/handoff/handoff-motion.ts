import { cssBezier, GD_BEZIER, gdSpringCurve, gdSpringEasing } from '@gymos/ui';
import { HANDOFF, handoffWait } from './handoff-spec';

/**
 * Web: the hand-off's own motion (auth design.md 7.9), on Web Animations as the approved script runs it.
 * Every delay is what is left of the part's time, so a part that starts late still ends on the clock.
 * Native: `handoff-motion.native.ts`.
 */
const OUT = cssBezier(GD_BEZIER.out);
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
const fadeOut = (node: HTMLElement, ms: number, easing: string) =>
  node.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing, fill: 'both' });

/** Today's content root: the ancestor of the slot that sits beside Today's sky. */
const todayContent = (slot: HTMLElement): HTMLElement => {
  for (let node = slot; node.parentElement !== null; node = node.parentElement)
    if (node.parentElement.querySelector(`:scope > .${GD_SKY_CLASS}`) !== null) return node;
  throw new Error('hand-off: the card slot is not inside Today');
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
      else runs.push(fadeOut(beside, HANDOFF.authFadeMs, 'ease'));
  runs.push(fadeOut(el(parts.form, 'the form'), HANDOFF.formFadeMs, 'linear'));
  return { from, runs };
};

/** The panel travels to the card slot's box on the layout spring (492 ms). */
export const handoffMove = (panel: unknown, from: DOMRect, slot: unknown): Animation =>
  el(panel, 'the panel').animate(
    [box(from), box(el(slot, 'the card slot').getBoundingClientRect())],
    {
      duration: gdSpringCurve('layout').durationMs,
      easing: gdSpringEasing('layout'),
      fill: 'forwards',
    },
  );

/** No card to become (a cleared day, a failed load): the panel fades where it is. */
export const handoffFade = (panel: unknown): Animation =>
  fadeOut(el(panel, 'the panel'), HANDOFF.fadeMs, 'ease');

/**
 * Today's side, under the panel: everything but the card slot fades in from 120 ms (240 ms `ease`), the
 * stage light comes up over 500 ms `linear`, and the phone's top veil returns from auth's height over 390 ms.
 * The dock, the tokens and the cards behind have their own entrances.
 */
export const handoffTodayArrive = (
  slotNode: unknown,
  authVeilHeight: number,
  elapsedMs: number,
): Animation[] => {
  const slot = el(slotNode, 'the card slot');
  const content = todayContent(slot);
  const runs: Animation[] = [];
  const fadeIn = (node: Element, ms: number, easing: string, at: number) => {
    const to = getComputedStyle(node).opacity;
    if (to === '0') return;
    runs.push(
      node.animate([{ opacity: 0 }, { opacity: to }], {
        duration: ms,
        easing,
        delay: handoffWait(at, elapsedMs),
        fill: 'backwards',
      }),
    );
  };
  for (let node: HTMLElement = slot; node !== content; node = el(node.parentElement, 'Today'))
    for (const beside of Array.from(el(node.parentElement, 'Today').children))
      if (beside !== node) fadeIn(beside, HANDOFF.chrome.ms, 'ease', HANDOFF.chrome.at);
  // The light is the slot's first sibling in the stage; each kind's pool comes up from nothing.
  const light = slot.parentElement?.firstElementChild;
  if (light !== undefined && light !== null && light !== slot)
    for (const pool of Array.from(light.children)) fadeIn(pool, HANDOFF.lightMs, 'linear', 0);
  const veil = content.parentElement?.querySelector(`:scope > .${GD_SKY_CLASS} > .gd-vig`);
  if (veil instanceof HTMLElement && Math.abs(veil.offsetHeight - authVeilHeight) > 0.5)
    runs.push(
      veil.animate([{ height: `${authVeilHeight}px` }, { height: `${veil.offsetHeight}px` }], {
        duration: HANDOFF.veilMs,
        easing: OUT,
        delay: handoffWait(0, elapsedMs),
      }),
    );
  return runs;
};

/** The auth layer's top veil, measured before its sky gives way. */
export const handoffVeilHeight = (layer: unknown): number => {
  const veil = el(layer, 'the auth layer').querySelector(`.${GD_SKY_CLASS} > .gd-vig`);
  if (!(veil instanceof HTMLElement)) throw new Error('hand-off: the auth layer has no veil');
  return veil.offsetHeight;
};

/** The card's face arrives in the panel: 260 ms on `out`, from 120 ms. */
export const handoffFaceIn = (node: unknown, elapsedMs: number): void => {
  el(node, 'the face').animate([{ opacity: 0 }, { opacity: 1 }], {
    duration: HANDOFF.face.ms,
    easing: OUT,
    delay: handoffWait(HANDOFF.face.at, elapsedMs),
    fill: 'backwards',
  });
};

/** A resize lands the hand-off at once: every part jumps to its end. */
export const handoffFinish = (runs: readonly Animation[]): void => {
  for (const run of runs) if (run.playState !== 'finished') run.finish();
};
