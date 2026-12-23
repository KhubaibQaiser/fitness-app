import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';
import { GD_MS } from '../../glass-deck/gd-motion';
import { useReducedMotion } from '../../motion/use-reduced-motion';
import { rangeFor, todayIso, type Iso } from '../calendar-math';
import { trapTab } from '../focus-trap';
import {
  calendarDeckLayout,
  calendarDeckPlace,
  dateInWordsWithAge,
  type DeckLayout,
} from './calendar-deck-logic';
import { CAL_CLOSE_MS, CAL_PICK_CLOSE_MS } from './calendar-deck-web-css';

type Panel = { layout: DeckLayout; today: Iso; min: Iso; max: Iso };

const isOutside = (event: MouseEvent<HTMLDialogElement>) => {
  const r = event.currentTarget.getBoundingClientRect();
  return (
    event.clientX < r.x ||
    event.clientX > r.x + r.width ||
    event.clientY < r.y ||
    event.clientY > r.y + r.height
  );
};

const noSubscription = () => () => undefined;
const noClockOnServer = () => null;

/** A Tab stop in the panel: in the tab order, not `aria-disabled`, and shown. */
const isStop = (el: HTMLElement) =>
  el.tabIndex >= 0 && el.getAttribute('aria-disabled') !== 'true' && el.getClientRects().length > 0;

/**
 * The web date field's panel (shared design.md 9.58): a `<dialog>` shown modal in the top layer, so the page behind
 * is inert and Escape asks it to close (MDN, `HTMLDialogElement.showModal()`); Tab wraps inside it (`trapTab`). Under 1024 it is
 * the sheet over the scrim; from 1024 a popover placed under the field (or above it) that follows the field while
 * the page scrolls, where a press outside closes it. It moves in once shown, moves out over 180 ms (120 ms fade under
 * reduced motion), then closes and gives focus back to the field. A pick closes it 260 ms later (O455).
 */
export const useDeckDateField = ({
  value,
  onChange,
  minDate,
  maxDate,
}: {
  value: string;
  onChange: (iso: Iso) => void;
  minDate: string | undefined;
  maxDate: string | undefined;
}) => {
  const reduced = useReducedMotion();
  // Today for the helper line's age, from the browser's clock only: the server render and hydration read none, so the
  // age never comes from the server's clock or time zone (review N8). It appears in the commit after hydration.
  const today = useSyncExternalStore(noSubscription, todayIso, noClockOnServer);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [on, setOn] = useState(false);
  const [up, setUp] = useState(false);
  const fieldRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const closing = useRef(false);

  const later = (fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  };
  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout);
    },
    [],
  );

  const finish = () => {
    closing.current = false;
    dialogRef.current?.close();
    setPanel(null);
    setOn(false);
    fieldRef.current?.focus({ preventScroll: true });
  };
  const close = () => {
    if (panel === null || closing.current) return;
    closing.current = true;
    setOn(false);
    later(finish, reduced ? GD_MS.reduced : CAL_CLOSE_MS);
  };
  const open = () => {
    if (panel !== null) return;
    // Today only on a press, after hydration: the static prerender never reads the clock (ADR-0028 W4).
    const today = todayIso();
    setPanel({
      layout: calendarDeckLayout(window.innerWidth),
      today,
      ...rangeFor(today, minDate, maxDate),
    });
  };

  const place = () => {
    const dialog = dialogRef.current;
    const field = fieldRef.current;
    if (dialog === null || field === null) return;
    const spot = calendarDeckPlace(
      field.getBoundingClientRect(),
      dialog.offsetHeight,
      window.innerHeight,
      getComputedStyle(field).direction === 'rtl',
      window.innerWidth,
    );
    dialog.style.top = `${String(spot.top)}px`;
    dialog.style.left = `${String(spot.x)}px`;
    setUp(spot.above);
  };

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (panel === null || dialog === null) return undefined;
    if (!dialog.open) dialog.showModal();
    if (panel.layout === 'pop') place();
    const frame = requestAnimationFrame(() => setOn(true));
    return () => cancelAnimationFrame(frame);
  }, [panel]);

  useEffect(() => {
    if (panel?.layout !== 'pop') return undefined;
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [panel]);

  return {
    reduced,
    panel,
    on,
    up,
    fieldRef,
    dialogRef,
    expanded: panel !== null,
    /** The helper line (O453), once a date is chosen and the browser's clock is known. */
    helper: value === '' || today === null ? null : dateInWordsWithAge(value, today),
    toggle: () => (panel === null ? open() : close()),
    onFieldKey: (event: KeyboardEvent<HTMLButtonElement>) => {
      if (event.key !== 'ArrowDown') return;
      event.preventDefault();
      open();
    },
    close,
    /** Escape: the dialog's `cancel`; it moves out instead of closing at once. */
    onCancel: (event: { preventDefault: () => void }) => {
      event.preventDefault();
      close();
    },
    /** The browser closed it anyway (a second Escape): tidy up. */
    onClosed: () => {
      if (panel !== null && !closing.current) finish();
    },
    /**
     * Tab wraps inside the panel, as the prototype's does (owner, 2026-12-20, "Wrap like prototype"): from the last
     * stop to the first and back, skipping what is out of the tab order or `aria-disabled` (N2).
     */
    onDialogKey: (event: KeyboardEvent<HTMLDialogElement>) => {
      if (event.key !== 'Tab') return;
      const to = trapTab(event.currentTarget, document.activeElement, event.shiftKey, isStop);
      if (to === null) return;
      event.preventDefault();
      to.focus();
    },
    onDialogClick: (event: MouseEvent<HTMLDialogElement>) => {
      if (event.target === event.currentTarget && isOutside(event)) close();
    },
    pick: (iso: Iso) => {
      onChange(iso);
      if (reduced) close();
      else later(close, CAL_PICK_CLOSE_MS);
    },
  };
};
