import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';
import { GD_MS } from '../../glass-deck/gd-motion';
import { useReducedMotion } from '../../motion/use-reduced-motion';
import { rangeFor, todayIso, type Iso } from '../calendar-math';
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

/**
 * The web date field's panel (shared design.md 9.58): a `<dialog>` shown modal in the top layer, so the page behind
 * is inert, Escape asks it to close and Tab stays inside (MDN, `HTMLDialogElement.showModal()`). Under 1024 it is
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
    /** The helper line (O453), once a date is chosen: a value comes from the user or a loaded draft, never the prerender. */
    helper: value === '' ? null : dateInWordsWithAge(value, todayIso()),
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
