/** Tokens rise 28 ms apart (design.md 5.1 item 4); a token that appears on a filter change grows in 300 ms. */
export const TOKEN_MOTION = { staggerMs: 28, appearMs: 300 } as const;
export const TOKEN_RISE: Keyframe[] = [
  { opacity: 0, transform: 'translateY(8px) scale(.7)' },
  { opacity: 1, transform: 'none' },
];
export const TOKEN_APPEAR: Keyframe[] = [
  { opacity: 0, transform: 'scale(.5)' },
  { opacity: 1, transform: 'none' },
];
/** The key of the "+N" token, last in the markup. */
export const MORE_KEY = '+more';

export type TokenEntrance = { wave: number; rising: ReadonlySet<string> };

/** Only tokens mounted in the entrance rise. A token inserted or reinserted later grows in. */
export const tokenEntrance = (
  previous: TokenEntrance,
  wave: number,
  visible: readonly string[],
): TokenEntrance => {
  if (wave !== previous.wave) return { wave, rising: new Set(visible) };
  const rising = new Set(visible.filter((id) => previous.rising.has(id)));
  return rising.size === previous.rising.size ? previous : { wave, rising };
};

export type TokenSpot = { x: number; y: number };
export type TokenMove =
  | { id: string; kind: 'appear' }
  | { id: string; kind: 'move'; dx: number; dy: number }
  | { id: string; kind: 'stay' };

/** What each token does when the filter changes (today.html `renderRail`): grow in, slide from where it was, or stay. */
export const tokenMoves = (
  before: ReadonlyMap<string, TokenSpot>,
  after: ReadonlyMap<string, TokenSpot>,
) =>
  [...after].map(([id, b]): TokenMove => {
    const o = before.get(id);
    if (o === undefined) return { id, kind: 'appear' };
    const dx = o.x - b.x;
    const dy = o.y - b.y;
    return dx === 0 && dy === 0 ? { id, kind: 'stay' } : { id, kind: 'move', dx, dy };
  });

/** A token's rise delay: its place in the markup, hidden tokens included (5.1 item 4, doc gap 18). */
export const riseDelay = (order: readonly string[], id: string) =>
  Math.max(0, order.indexOf(id)) * TOKEN_MOTION.staggerMs;
