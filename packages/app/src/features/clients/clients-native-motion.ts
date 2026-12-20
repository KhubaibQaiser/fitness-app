/**
 * Which native rows play a motion when they mount (design.md 7.1, 7.4). A list's cells mount when a new answer
 * lands and also when a scroll brings them in, so only the rows a new answer brings play, once each: on the first
 * answer the first 16 enter (none under reduced motion); on a later one, the rows that were not drawn before
 * arrive. The tabs are all mounted at start, so the first answer lands out of sight: the entrance plays again
 * each time the tab comes into view from another tab, as the web route mounting plays it (O423). `ids` is who still has their motion to play; a row takes its id out once it has mounted.
 */
export type ClientsNativePhase = {
  key: string | null;
  kind: 'none' | 'enter' | 'reflow';
  ids: Set<string>;
};

export const clientsNativePhase = (
  was: ClientsNativePhase,
  key: string | null,
  s: {
    /** The first answer's rows that enter: the first 16. */
    first: readonly string[];
    /** Who was drawn just before the new answer. */
    before: ReadonlySet<string>;
    /** Who the new answer draws. */
    now: readonly string[];
    reduced: boolean;
    /** The tab has come back into view: the first rows enter again, as the web route mounting plays it. */
    replay: boolean;
  },
): ClientsNativePhase => {
  if (s.replay && key !== null) {
    // Only the first rows drawn now: one off screen would play later, when a scroll brings it in.
    const drawn = new Set(s.now);
    return {
      key,
      kind: 'enter',
      ids: new Set(s.reduced ? [] : s.first.filter((id) => drawn.has(id))),
    };
  }
  if (key === was.key) return was;
  if (key === null) return { key, kind: 'none', ids: new Set() };
  if (was.key === null) return { key, kind: 'enter', ids: new Set(s.reduced ? [] : s.first) };
  return { key, kind: 'reflow', ids: new Set(s.now.filter((id) => !s.before.has(id))) };
};
