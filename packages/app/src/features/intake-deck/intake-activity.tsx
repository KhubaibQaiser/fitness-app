'use client';

import { useId, type CSSProperties } from 'react';
import { GdRoll } from '@gymos/ui';
import { GdWellSection } from '../../glass-deck/gd-well-section';
import { ACTIVITY_LEVELS } from '../../lib/activity-levels';
import { IntakeFieldError } from './intake-field-error';
import { IntakeIcon } from './intake-icon';
import type { IntakeModel } from './use-intake-screen';
import { useIntakeStops } from './use-intake-stops';

/** The level descriptions under the stops (design 5.7, O434). */
const DESCRIPTIONS = {
  '1.2': 'Desk work and little exercise.',
  '1.375': 'Light exercise 1 to 3 days a week.',
  '1.55': 'Exercise 3 to 5 days a week.',
  '1.725': 'Hard exercise 6 to 7 days a week.',
  '1.9': 'Training twice a day, or a physical job.',
} as const;

/**
 * Activity (design 5.7): the adherence stops of shared 9.45 with the five levels, nothing chosen at first and
 * required; the value line, the ends, and the chosen level's description under them. No last-week tick.
 */
export const IntakeActivity = ({ m }: { m: IntakeModel }) => {
  const lineId = useId();
  const at = ACTIVITY_LEVELS.findIndex((a) => a.value === m.values.activity);
  const level = ACTIVITY_LEVELS[at];
  const stops = useIntakeStops(m, at < 0 ? null : at);
  const error = m.errors.activity;
  const rail: CSSProperties & { '--v': number } = { '--v': at < 0 ? 0 : at / 4 };
  return (
    <GdWellSection
      glyph={<IntakeIcon name="pulse" size={14} stroke={2.2} />}
      title="Activity"
      required
      className={error === undefined ? undefined : 'bad'}
    >
      <span className={level === undefined ? 'vl q' : 'vl'}>
        {level === undefined ? (
          'How active is the client in a normal week?'
        ) : (
          <GdRoll value={level.label} ready={m.mounted && !m.reduced} />
        )}
      </span>
      <span
        role="radiogroup"
        aria-label="Activity"
        aria-required
        aria-describedby={lineId}
        aria-invalid={error !== undefined || undefined}
        className={level === undefined ? 'adh unset' : 'adh'}
        style={rail}
      >
        <span className="rail">
          <span className="fill" />
        </span>
        <span className="knob" aria-hidden />
        <span className="stops">
          {ACTIVITY_LEVELS.map((a, i) => (
            <button
              key={a.value}
              type="button"
              role="radio"
              aria-checked={i === at}
              aria-label={a.label}
              tabIndex={i === (at < 0 ? 0 : at) ? 0 : -1}
              ref={stops.ref(i)}
              onClick={() => stops.choose(i)}
              onKeyDown={stops.onKeyDown(i)}
            />
          ))}
        </span>
      </span>
      <span className="ends">
        <span>Sedentary</span>
        <span>Athlete</span>
      </span>
      {error === undefined ? (
        <span id={lineId} className="hlp">
          {level === undefined ? '' : DESCRIPTIONS[level.value]}
        </span>
      ) : (
        <IntakeFieldError id={lineId} error={error} />
      )}
    </GdWellSection>
  );
};
