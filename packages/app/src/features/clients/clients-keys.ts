/** Where the key was pressed: the page, the search, another text field, or another control (a button, a row). */
export type ClientsKeyEvent = {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  isComposing: boolean;
  on: 'page' | 'search' | 'field' | 'control';
};

export type ClientsKeyAction = 'search' | 'next' | 'previous' | 'open' | 'escape';

/**
 * What a key does on the roster (design.md 8.2), or null when it is not the screen's: with Command, Control or
 * Alt, during composition, or typed into a field. The caller calls `preventDefault` only for a non-null answer.
 */
export const clientsKey = (e: ClientsKeyEvent): ClientsKeyAction | null => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing || e.on === 'field') return null;
  switch (e.key) {
    case '/':
      return e.on === 'search' ? null : 'search';
    case 'ArrowDown':
      return 'next';
    case 'ArrowUp':
      return 'previous';
    case 'Enter':
      // On a button or a row, Enter is that control's own press; in the search it is the field's submit.
      return e.on === 'page' ? 'open' : null;
    case 'Escape':
      return e.on === 'search' ? 'escape' : null;
    default:
      return null;
  }
};
