import { useState } from 'react';
import { useMedia } from 'tamagui';
import { rangeFor, todayIso, type Iso } from './calendar-math';

/** Open state, the popover-or-sheet choice (a sheet below 744 px) and the allowed range. */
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
  const today = todayIso();
  const { min, max } = rangeFor(today, minDate, maxDate);
  return {
    open,
    setOpen,
    compact: !(media.tablet === true || media.desktop === true),
    today,
    min,
    max,
    pick: (iso: Iso) => {
      onChange(iso);
      setOpen(false);
    },
  };
};
