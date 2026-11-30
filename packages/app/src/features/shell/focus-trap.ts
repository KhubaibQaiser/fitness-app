const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/**
 * Tab inside an open modal dialog (F6 N5): the element focus wraps to, or null when the browser's own
 * step stays inside. Focus outside the dialog comes back to its first (or, going back, last) stop.
 */
export const trapTab = (
  dialog: HTMLElement,
  active: Element | null,
  back: boolean,
): HTMLElement | null => {
  const stops = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)];
  const first = stops[0];
  const last = stops[stops.length - 1];
  if (first === undefined || last === undefined) return dialog;
  if (active === null || !dialog.contains(active)) return back ? last : first;
  if (back && active === first) return last;
  if (!back && active === last) return first;
  return null;
};
