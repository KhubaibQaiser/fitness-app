import { useEffect, useRef, useState } from 'react';
import { useMedia, type TamaguiElement } from 'tamagui';
import { rangeFor, todayIso, type Iso } from '../calendar-math';
import { useOverlayShadow } from '../use-overlay-shadow';

/**
 * Open state, the popover-or-sheet choice (a sheet below 744 px), the allowed range and the overlay shadow.
 * When the calendar closes (a pick, Escape, a press outside), focus returns to the field's button: the
 * popover's own return lands on its wrapper, which can't take focus (review B1).
 */
export const useDateField = ({
  onChange,
  minDate,
  maxDate,
}: {
  onChange: (isoDate: string) => void;
  minDate: string | undefined;
  maxDate: string | undefined;
}) => {
  const [open, setOpen] = useState(false);
  const media = useMedia();
  const shadow = useOverlayShadow();
  const triggerRef = useRef<TamaguiElement | null>(null);
  const wasOpen = useRef(false);
  // Today and the range only while the calendar is open: opening is a press after hydration, so the static
  // prerender never reads the clock (ADR-0028 W4).
  const today = open ? todayIso() : null;

  useEffect(() => {
    const node = triggerRef.current;
    if (wasOpen.current && !open && node && 'focus' in node && typeof node.focus === 'function')
      node.focus();
    wasOpen.current = open;
  }, [open]);

  return {
    open,
    setOpen,
    triggerRef,
    compact: !(media.tablet === true || media.desktop === true),
    shadow,
    calendar: today === null ? null : { today, ...rangeFor(today, minDate, maxDate) },
    pick: (iso: Iso) => {
      onChange(iso);
      setOpen(false);
    },
  };
};
