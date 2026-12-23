'use client';

import type { ReactNode } from 'react';
import { DateField, type DateFieldTrigger } from '@gymos/ui';
import type { BirthDate } from './use-birth-date';

export const BirthDateCalendar = ({
  m,
  children,
}: {
  m: BirthDate;
  children: (trigger: DateFieldTrigger) => ReactNode;
}) => (
  <DateField
    label="Date of birth"
    value={m.picked}
    onChange={m.pick}
    trigger={children}
    {...m.bounds}
  />
);
