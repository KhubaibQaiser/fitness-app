/**
 * The notice row an arrow key moves to (design.md 8.2): the next or previous one from the focused row, the first
 * when none has focus, held at either end. Null with no rows, or with Command, Control or Alt held.
 */
export const inboxStep = (
  ids: readonly string[],
  focused: string | null,
  key: string,
  mods: { metaKey: boolean; ctrlKey: boolean; altKey: boolean },
): string | null => {
  if (key !== 'ArrowDown' && key !== 'ArrowUp') return null;
  if (mods.metaKey || mods.ctrlKey || mods.altKey || ids.length === 0) return null;
  const at = focused === null ? -1 : ids.indexOf(focused);
  if (at === -1) return ids[0] ?? null;
  const to = Math.min(ids.length - 1, Math.max(0, at + (key === 'ArrowDown' ? 1 : -1)));
  return ids[to] ?? null;
};
