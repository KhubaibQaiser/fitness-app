const isEditable = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

export type PaletteKey = Pick<
  KeyboardEvent,
  'key' | 'metaKey' | 'ctrlKey' | 'altKey' | 'defaultPrevented' | 'target'
>;

/** What a key does to the palette. A "/" another listener already claimed (Clients' search) is left alone. */
export const paletteKeyAction = (e: PaletteKey): 'toggle' | 'slash' | null => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') return 'toggle';
  if (
    e.key === '/' &&
    !e.metaKey &&
    !e.ctrlKey &&
    !e.altKey &&
    !e.defaultPrevented &&
    !isEditable(e.target)
  )
    return 'slash';
  return null;
};
