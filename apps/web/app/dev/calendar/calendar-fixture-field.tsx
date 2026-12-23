'use client';

import { useState } from 'react';
import {
  calendarDateYearsAgo,
  DateField,
  GD_GLASS_STYLE_HREF,
  GlassDeckSky,
  glassDeckWebCss,
  todayCalendarDate,
} from '@gymos/ui';

const PAGE = `.cal-fx{position:fixed;inset:0;overflow:auto;color:var(--gd-ink);font:400 16px/24px "Onest",system-ui,sans-serif}
.cal-fx main{position:relative;z-index:1;max-width:664px;margin:0 auto;padding:12px 16px 120px}
.cal-fx h1{margin:0;min-height:52px;display:flex;align-items:center;font:650 24px/28px "Schibsted Grotesk","Onest",sans-serif;letter-spacing:-.02em;color:var(--gd-ink-sky)}
.cal-fx .pane{margin-top:12px;border-radius:28px;padding:12px}
.cal-fx .well{border-radius:16px;padding:12px 16px;background:var(--gd-well);box-shadow:inset 0 2px 4px -1px var(--gd-well-sh),inset 0 -1px 0 var(--gd-well-lo),0 1px 0 var(--gd-well-lip)}
.cal-fx h3{margin:0 0 4px;font:650 14px/20px "Onest",sans-serif}
@media (min-width:1024px){.cal-fx main{padding-top:24px}.cal-fx .pane{padding:16px}.cal-fx .well{padding:16px}}`;

/** The stand-in page around the field: the sky, the title and one glass pane with the client well. */
export const CalendarFixtureField = ({
  initial,
  missing,
}: {
  initial: string;
  missing: boolean;
}) => {
  const [dob, setDob] = useState(initial);
  return (
    <div className="cal-fx">
      <style href={GD_GLASS_STYLE_HREF} precedence="default">
        {glassDeckWebCss()}
      </style>
      <style href="cal-fx" precedence="default">
        {PAGE}
      </style>
      <GlassDeckSky veil />
      <main>
        <h1>New client</h1>
        <div className="pane gd-glass" data-gd-depth="mid">
          <section className="well" aria-label="Client">
            <h3>Client</h3>
            <DateField
              label="Date of birth"
              required
              value={dob}
              onChange={setDob}
              // The date-of-birth bounds (use-dob-bounds.ts); read only when the panel opens.
              maxDate={todayCalendarDate()}
              minDate={calendarDateYearsAgo(120)}
              error={missing && dob === '' ? 'Enter a date of birth' : null}
            />
          </section>
        </div>
      </main>
    </div>
  );
};
