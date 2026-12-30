'use client';

import { GdButton } from '../../../glass-deck/gd-button/gd-button';
import { BirthDateCalendar } from '../../client-birth-date/birth-date-calendar';
import type { BirthDate } from '../../client-birth-date/use-birth-date';

export const ClientPageBirthDateStep = ({
  m,
  label,
  todayRow,
}: {
  m: BirthDate;
  label: string;
  todayRow: boolean;
}) => (
  <BirthDateCalendar m={m}>
    {({ ref, toggle }) => (
      <span
        style={{ display: 'grid', flex: 1 }}
        ref={(el) => {
          ref.current = el?.querySelector<HTMLButtonElement>('[role=button]') ?? null;
        }}
      >
        <GdButton
          kind="primary"
          label={m.saving ? 'Saving…' : label}
          todayRow={todayRow}
          shortcuts="Enter"
          onPress={() => {
            if (!m.saving) toggle();
          }}
        />
      </span>
    )}
  </BirthDateCalendar>
);
