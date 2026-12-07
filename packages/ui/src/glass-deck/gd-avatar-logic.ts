import { segmentDurations } from './gd-keyframes';

/** Avatar token numbers (shared design.md section 9.4). `gd-avatar-logic.test.ts` compares them with the doc. */
export const GD_TOKEN = {
  /** Disc diameter: phone token, desktop token (Today's file), and the shared list row's disc (O200). */
  phone: 44,
  desktop: 40,
  row: 40,
  badge: 20,
  /** The badge sits this far out of the disc's top right. */
  badgeOut: -4,
  checkSize: 20,
  /** The state icon and the badge scale from, or to, this. */
  iconScale: 0.4,
  stateMs: 240,
  iconMs: 390,
  popScale: 1.16,
  popOffsets: [0, 0.35, 1],
  popMs: 420,
  /** How many clients the phone row shows before the "+N" token. */
  phoneVisible: 6,
} as const;

/** The pop's two keyframe segments: 147 ms up, 273 ms back. */
export const gdPopSegments = (): number[] => segmentDurations(GD_TOKEN.popMs, GD_TOKEN.popOffsets);

/**
 * Two letters, upper case: the first letter of the first word and of the last word; a one-word name
 * gives its first two letters. Punctuation is not a letter: "Adnan (Demo)" gives "AD", not "A(". Digits
 * count, as in the prototype ("Demo client 12" gives "D1"). A name with no letters is a caller's bug, so it throws.
 */
export const gdInitials = (name: string): string => {
  const words = name
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(/^[^\p{L}\p{N}]+/u, ''))
    .filter(Boolean);
  const first = words[0];
  const last = words[words.length - 1];
  if (first === undefined || last === undefined) throw new Error('gdInitials: empty name');
  const letters =
    words.length === 1
      ? Array.from(first).slice(0, 2)
      : [Array.from(first)[0] ?? '', Array.from(last)[0] ?? ''];
  return letters.join('').toLocaleUpperCase();
};

export type GdTokenClient = { id: string; done: boolean; current?: boolean };

/**
 * The phone row (Today 3.4, O181): the current client first, then to-do before done, in the order given;
 * the first six are drawn and "+N" counts the hidden to-do clients. `more` 0 draws no "+N" token.
 */
export const gdVisibleTokens = (
  clients: readonly GdTokenClient[],
  limit: number = GD_TOKEN.phoneVisible,
): { shown: GdTokenClient[]; more: number } => {
  const rank = (c: GdTokenClient) => (c.current ? 0 : c.done ? 2 : 1);
  const ordered = clients
    .map((c, i) => ({ c, i }))
    .sort((a, b) => rank(a.c) - rank(b.c) || a.i - b.i)
    .map(({ c }) => c);
  return {
    shown: ordered.slice(0, limit),
    more: ordered.slice(limit).filter((c) => !c.done).length,
  };
};

export type GdTokenState = 'todo' | 'done' | 'loading';

/**
 * What the disc, its text and its parts wear in a state (9.4). `onLens`: the done fill. `quiet`: on Today's
 * cleared day a done token goes quiet, `g1` with an `ink-2` check, so the ring is the one loud thing
 * (today.html `.cleared .tok.done .disc`).
 */
export const gdTokenLook = (state: GdTokenState, quiet = false) =>
  ({
    fill: state === 'done' ? (quiet ? 'g1' : 'lens') : state === 'loading' ? 'field' : 'g1',
    text: state === 'done' ? (quiet ? 'ink2' : 'onLens') : 'ink',
    ring: state === 'loading' ? 'edge' : null,
    showInitials: state === 'todo',
    showCheck: state === 'done',
    showBadge: state === 'todo',
  }) as const;
