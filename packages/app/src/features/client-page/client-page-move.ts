import {
  GD_OPEN_MOVE,
  gdMoveBoxToInsets,
  gdMoveFrames,
  gdSpringEasing,
  type GdMoveDirection,
} from '@gymos/ui';

type Box = { x: number; y: number; width: number; height: number };

/** A window box as the pane's logical insets inside its host (shared 9.20's maths). */
const insets = (b: Box, host: DOMRect, rtl: boolean) => {
  // Named fields, not `...b`: a DOMRect's fields are prototype getters, so a spread of one drops width and height.
  const i = gdMoveBoxToInsets(
    { x: b.x - host.left, y: b.y - host.top, width: b.width, height: b.height },
    host,
    rtl,
  );
  return {
    top: `${i.top}px`,
    insetInlineStart: `${i.start}px`,
    insetInlineEnd: `${i.end}px`,
    bottom: `${i.bottom}px`,
  };
};

/**
 * Phone (owner, 2026-12-11): the open-client move (shared 9.20, Clients 7.7 and 7.8) on the page's own pane, so
 * the surface that grows out of the tapped row is the page itself, with no card in between. Its box and radius
 * (20 to 28) run on the layout spring, position and size and never `scale`; the content and the pane fade as
 * `gdMoveFrames` says. Open lets the pane's CSS take over at its rest; back holds it on the row. Resolves when
 * the move has run; rejects with an `AbortError` if the pane leaves first.
 */
export const clientPageMove = (
  pane: HTMLElement,
  content: HTMLElement | null,
  row: Box,
  dir: GdMoveDirection,
): Promise<unknown> => {
  const hostEl = pane.parentElement;
  if (hostEl === null) throw new Error('clientPageMove: the pane has no host');
  const host = hostEl.getBoundingClientRect();
  const rtl = getComputedStyle(hostEl).direction === 'rtl';
  const rest = pane.getBoundingClientRect();
  const open = dir === 'open';
  const ends = [insets(row, host, rtl), insets(rest, host, rtl)];
  const { row: small, page: big } = GD_OPEN_MOVE.radius;
  const spring = {
    duration: GD_OPEN_MOVE.moveMs,
    easing: gdSpringEasing('layout'),
    fill: open ? 'backwards' : 'forwards',
  } as const;
  const linear = { ...spring, easing: 'linear' };
  const fades = gdMoveFrames(dir, 'phone');
  const move = pane.animate(
    (open ? ends : ends.reverse()).map((at, i) => ({
      ...at,
      borderRadius: `${(i === 0) === open ? small : big}px`,
    })),
    spring,
  );
  if (fades.content !== null && content !== null) content.animate(fades.content, linear);
  if (fades.card !== null) pane.animate(fades.card, linear);
  return move.finished;
};
