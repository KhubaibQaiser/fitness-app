import { MONTHS } from '../calendar-math';
import { CalendarDeckIcon } from './calendar-deck-icon';
import type { DeckView } from './calendar-deck-logic';

const STEP_NAMES: Readonly<Record<DeckView, readonly [string, string]>> = {
  days: ['Previous month', 'Next month'],
  months: ['Previous year', 'Next year'],
  years: ['Earlier years', 'Later years'],
};

/**
 * The calendar's head (9.58): earlier, the month and year pills, later. The pill whose view is open is on the lens
 * (`aria-pressed`); earlier or later with nowhere to go is at .35 and does nothing.
 */
export const CalendarDeckHead = ({
  view,
  y,
  m,
  canEarlier,
  canLater,
  onStep,
  onToggle,
}: {
  view: DeckView;
  y: number;
  m: number;
  canEarlier: boolean;
  canLater: boolean;
  onStep: (dir: -1 | 1) => void;
  onToggle: (view: 'months' | 'years') => void;
}) => {
  const [earlier, later] = STEP_NAMES[view];
  const month = MONTHS[m] ?? '';
  return (
    <div className="chead">
      <button
        type="button"
        className="nav"
        data-press=""
        aria-label={earlier}
        aria-disabled={canEarlier ? undefined : true}
        tabIndex={canEarlier ? undefined : -1}
        onClick={() => onStep(-1)}
      >
        <CalendarDeckIcon name="prev" />
      </button>
      <div className="mid">
        <button
          type="button"
          className="pill"
          data-press=""
          aria-pressed={view === 'months'}
          aria-label={`Choose month, ${month}`}
          onClick={() => onToggle('months')}
        >
          {month}
          <CalendarDeckIcon name="down" />
        </button>
        <button
          type="button"
          className="pill"
          data-press=""
          aria-pressed={view === 'years'}
          aria-label={`Choose year, ${String(y)}`}
          onClick={() => onToggle('years')}
        >
          {y}
          <CalendarDeckIcon name="down" />
        </button>
      </div>
      <button
        type="button"
        className="nav"
        data-press=""
        aria-label={later}
        aria-disabled={canLater ? undefined : true}
        tabIndex={canLater ? undefined : -1}
        onClick={() => onStep(1)}
      >
        <CalendarDeckIcon name="next" />
      </button>
    </div>
  );
};
