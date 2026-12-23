import { parseIso, type Iso } from '../calendar-math';
import { CalendarDeckDays } from './calendar-deck-days';
import { CalendarDeckGrid } from './calendar-deck-grid';
import { CalendarDeckHead } from './calendar-deck-head';
import { useCalendarDeck } from './use-calendar-deck';

/**
 * The calendar inside the panel (9.58): the head, then a body 286 tall in each of its three views (days, months,
 * years), which changes by sliding a month or scaling a view. The head changes at once.
 */
export const CalendarDeck = ({
  value,
  opensOn,
  today,
  min,
  max,
  reduced,
  onPick,
  label,
}: {
  label: string;
  value: string;
  opensOn: Iso;
  today: Iso;
  min: Iso;
  max: Iso;
  reduced: boolean;
  onPick: (iso: Iso) => void;
}) => {
  const cal = useCalendarDeck({ label, value, opensOn, min, max, reduced, onPick });
  const now = parseIso(today);
  const { shown } = cal;
  return (
    <>
      <CalendarDeckHead
        view={cal.view}
        y={cal.y}
        m={cal.m}
        canEarlier={cal.canEarlier}
        canLater={cal.canLater}
        onStep={cal.step}
        onToggle={cal.toggle}
      />
      <div ref={cal.bodyRef} className="cbody">
        <div key={cal.shownKey} className={cal.motion === '' ? 'view' : `view ${cal.motion}`}>
          {shown.view === 'days' ? (
            <CalendarDeckDays
              y={shown.y}
              m={shown.m}
              focus={cal.focus}
              value={value}
              today={today}
              min={min}
              max={max}
              currentAttr={cal.currentAttr}
              onPick={cal.pickDay}
              onKeyDown={cal.onDaysKey}
            />
          ) : (
            <CalendarDeckGrid
              kind={shown.view}
              y={shown.y}
              m={shown.m}
              todayY={now?.y ?? 0}
              todayM={now?.m ?? 0}
              open={cal.months}
              years={cal.years}
              cellNow={cal.cellNow}
              currentAttr={cal.currentAttr}
              onPick={shown.view === 'months' ? cal.pickMonth : cal.pickYear}
              onKeyDown={cal.onGridKey}
            />
          )}
        </div>
      </div>
      <div className="sr" aria-live="polite">
        {cal.said}
      </div>
    </>
  );
};
