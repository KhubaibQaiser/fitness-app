import type { KeyboardEvent } from 'react';
import { isAvailable, MONTHS, parseIso, type Iso } from '../calendar-math';
import { calendarDeckGrid, deckDayName } from './calendar-deck-logic';
import { useCalendarDisc } from './use-calendar-disc';

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] as const;

/**
 * The days (9.58): the weekday row, then six rows of seven 44 px buttons, each a 40 px disc. A neighbouring month's
 * cell stays empty and hidden from assistive technology (O456); a day outside the allowed dates is dimmed and says
 * so (O452). The one lens disc sits behind the chosen day.
 */
export const CalendarDeckDays = ({
  y,
  m,
  focus,
  value,
  today,
  min,
  max,
  currentAttr,
  onPick,
  onKeyDown,
}: {
  y: number;
  m: number;
  focus: Iso;
  value: string;
  today: Iso;
  min: Iso;
  max: Iso;
  currentAttr: string;
  onPick: (iso: Iso) => void;
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
}) => {
  const disc = useCalendarDisc(value, `${String(y)}-${String(m)}`);
  return (
    <>
      <div className="wk" aria-hidden="true">
        {WEEKDAYS.map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>
      <div
        ref={disc.gridRef}
        className="days"
        role="group"
        aria-label={`${MONTHS[m] ?? ''} ${String(y)}`}
        onKeyDown={onKeyDown}
      >
        <i ref={disc.discRef} className="disc" aria-hidden="true" />
        {calendarDeckGrid(y, m).map((iso, i) => {
          if (iso === null)
            return <span key={`e${String(i)}`} className="d e" aria-hidden="true" />;
          const selected = iso === value;
          const isToday = iso === today;
          const open = isAvailable(iso, min, max);
          return (
            <button
              key={iso}
              type="button"
              className={['d', isToday ? 'today' : '', selected ? 'sel' : '']
                .filter(Boolean)
                .join(' ')}
              tabIndex={iso === focus ? 0 : -1}
              {...(iso === focus ? { [currentAttr]: '' } : {})}
              aria-disabled={open ? undefined : true}
              aria-pressed={selected ? true : undefined}
              aria-label={deckDayName(iso, { selected, today: isToday, min, max })}
              onClick={() => onPick(iso)}
            >
              <span>{parseIso(iso)?.d}</span>
            </button>
          );
        })}
      </div>
    </>
  );
};
