const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[contenteditable="true"],[tabindex]:not([tabindex="-1"])';

/**
 * Tab inside an open modal dialog (F6 N5): the element focus wraps to, or null when the browser's own
 * step stays inside. Focus outside the dialog comes back to its first (or, going back, last) stop, and with
 * the dialog itself focused, Shift-Tab goes to the last stop. `isVisible` drops stops that cannot take focus
 * because they are not shown (a hidden first or last stop would break the wrap); the default keeps them all.
 */
export const trapTab = (
  dialog: HTMLElement,
  active: Element | null,
  back: boolean,
  isVisible: (stop: HTMLElement) => boolean = () => true,
): HTMLElement | null => {
  const stops = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(isVisible);
  const first = stops[0];
  const last = stops[stops.length - 1];
  if (first === undefined || last === undefined) return dialog;
  if (active === null || !dialog.contains(active)) return back ? last : first;
  if (active === dialog) return back ? last : null;
  if (back && active === first) return last;
  if (!back && active === last) return first;
  return null;
};
