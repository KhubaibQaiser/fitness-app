const leaving = new WeakSet<Element>();
let cameFrom: HTMLElement | null = null;

const gripOf = (frame: Element | null | undefined): HTMLElement | null =>
  frame && !leaving.has(frame) ? frame.querySelector<HTMLElement>('[tabindex="0"]') : null;

export const noteToastFocus = (frame: HTMLElement, from: EventTarget | null): void => {
  if (!(from instanceof HTMLElement) || from.contains(frame)) cameFrom = null;
  else if (frame.parentElement?.contains(from) !== true) cameFrom = from;
};

export const passToastFocus = (frame: HTMLElement): void => {
  leaving.add(frame);
  const active = frame.ownerDocument.activeElement;
  if (active === null || !frame.contains(active) || !active.matches(':focus-visible')) return;
  const next = gripOf(frame.nextElementSibling) ?? gripOf(frame.previousElementSibling) ?? cameFrom;
  next?.focus({ preventScroll: true });
};
