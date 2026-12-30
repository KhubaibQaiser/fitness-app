'use client';

import { BirthDateCalendar } from '../../client-birth-date/birth-date-calendar';
import type { BirthDate } from '../../client-birth-date/use-birth-date';

export const ClientPageAgeEdit = ({ m }: { m: BirthDate }) => (
  <BirthDateCalendar m={m}>
    {({ ref, expanded, toggle }) => (
      <button
        ref={ref}
        type="button"
        className="lnk"
        aria-label="Edit date of birth"
        aria-haspopup="dialog"
        aria-expanded={expanded}
        aria-disabled={m.saving || undefined}
        onClick={m.saving ? undefined : toggle}
      >
        Edit
      </button>
    )}
  </BirthDateCalendar>
);
