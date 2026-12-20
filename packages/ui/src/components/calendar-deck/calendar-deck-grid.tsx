import type { KeyboardEvent } from 'react';
import { MONTHS } from '../calendar-math';
import { deckMonthName } from './calendar-deck-logic';

/**
 * The months (twelve, four across) or the years (four across, in a list that scrolls from the earliest allowed year
 * to the latest) (9.58). The chosen one is on the lens; this month or this year, when not chosen, has the ring; one
 * outside the allowed dates is dimmed and does nothing.
 */
export const CalendarDeckGrid = ({
  kind,
  y,
  m,
  todayY,
  todayM,
  open,
  years,
  cellNow,
  currentAttr,
  onPick,
  onKeyDown,
}: {
  kind: 'months' | 'years';
  y: number;
  m: number;
  todayY: number;
  todayM: number;
  /** The months that can be picked in `y`. */
  open: readonly number[];
  years: readonly number[];
  cellNow: number;
  currentAttr: string;
  onPick: (choice: number) => void;
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
}) => {
  const choices = kind === 'months' ? MONTHS.map((_, i) => i) : years;
  const grid = (
    <div
      className="grid4"
      role="group"
      aria-label={
        kind === 'months'
          ? `Months of ${String(y)}`
          : `Years, ${String(years[0])} to ${String(years[years.length - 1])}`
      }
      onKeyDown={onKeyDown}
    >
      {choices.map((choice) => {
        const selected = choice === (kind === 'months' ? m : y);
        const available = kind === 'years' || open.includes(choice);
        const now = kind === 'months' ? y === todayY && choice === todayM : choice === todayY;
        const focused = choice === cellNow;
        return (
          <button
            key={choice}
            type="button"
            data-press=""
            className={['c', selected ? 'sel' : '', now ? 'now' : ''].filter(Boolean).join(' ')}
            tabIndex={focused ? 0 : -1}
            {...(focused ? { [currentAttr]: '' } : {})}
            aria-disabled={available ? undefined : true}
            aria-pressed={selected ? true : undefined}
            aria-label={
              kind === 'months'
                ? deckMonthName(y, choice, { selected, available })
                : `${String(choice)}${selected ? ', selected' : ''}`
            }
            onClick={() => onPick(choice)}
          >
            {kind === 'months' ? (MONTHS[choice] ?? '').slice(0, 3) : choice}
          </button>
        );
      })}
    </div>
  );
  return kind === 'years' ? (
    <div className="yscroll" tabIndex={-1}>
      {grid}
    </div>
  ) : (
    grid
  );
};
