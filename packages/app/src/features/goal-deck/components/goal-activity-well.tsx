'use client';

import { useId } from 'react';
import { GdRoll } from '@gymos/ui';
import { GdStops } from '../../../glass-deck/gd-stops/gd-stops';
import { GdWellSection } from '../../../glass-deck/gd-well-section/gd-well-section';
import { ACTIVITY_DESCRIPTIONS, ACTIVITY_LEVELS } from '../../../lib/activity-levels';
import { IntakeIcon } from '../../intake-deck/components/intake-icon';
import type { GoalForm } from '../use-goal-form';
import { GoalFieldError } from './goal-field-error';

export const GoalActivityWell = ({ m }: { m: GoalForm }) => {
  const lineId = useId();
  const level = ACTIVITY_LEVELS.find((a) => a.value === m.values.activity);
  const error = m.errors.activity;
  return (
    <GdWellSection
      glyph={<IntakeIcon name="pulse" size={14} stroke={2.2} />}
      title="Activity"
      className={error === undefined ? undefined : 'bad'}
    >
      <span className={level === undefined ? 'vl q' : 'vl'}>
        {level === undefined ? (
          `How active is ${m.first} in a normal week?`
        ) : (
          <GdRoll value={level.label} ready={m.ready && !m.form.reduced} />
        )}
      </span>
      <GdStops
        label="Activity"
        stops={ACTIVITY_LEVELS}
        value={m.values.activity}
        onChange={(activity) => m.edit({ activity, targetKcal: null }, 'activity')}
        lineId={lineId}
        invalid={error !== undefined}
        required
        entryRef={m.target('activity')}
      />
      <span className="ends">
        <span>{ACTIVITY_LEVELS[0].label}</span>
        <span>{ACTIVITY_LEVELS[4].label}</span>
      </span>
      {error === undefined ? (
        <span id={lineId} className="hlp">
          {level === undefined ? 'Choose the closest one.' : ACTIVITY_DESCRIPTIONS[level.value]}
        </span>
      ) : (
        <GoalFieldError id={lineId} error={error} />
      )}
    </GdWellSection>
  );
};
