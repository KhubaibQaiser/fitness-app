'use client';

import { BirthDateCalendar } from '../../client-birth-date/birth-date-calendar';
import type { BirthDate } from '../../client-birth-date/use-birth-date';

export const GoalBirthDateLink = ({ m }: { m: BirthDate }) => (
  <BirthDateCalendar m={m}>
    {({ ref, expanded, toggle }) => (
      <button
        ref={ref}
        type="button"
        className="lnk"
        aria-haspopup="dialog"
        aria-expanded={expanded}
        aria-disabled={m.saving || undefined}
        onClick={m.saving ? undefined : toggle}
      >
        {m.saving ? 'Saving…' : 'Add a date of birth'}
      </button>
    )}
  </BirthDateCalendar>
);
