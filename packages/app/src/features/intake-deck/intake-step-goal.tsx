'use client';

import { useId } from 'react';
import type { GoalPreset } from '@gymos/core/nutrition';
import { GdGoal } from '../../glass-deck/gd-goal/gd-goal';
import { GdSegmented } from '../../glass-deck/gd-segmented';
import { GdWellSection } from '../../glass-deck/gd-well-section';
import { formatBodyWeight } from '../../lib/format/units';
import { GOAL_PRESET_OPTIONS } from '../../lib/goal-options';
import { IntakeBanners } from './intake-banners';
import { IntakeField } from './intake-field';
import { IntakeFieldError } from './intake-field-error';
import { IntakeIcon } from './intake-icon';
import { intakeWeightKg } from './intake-numbers';
import { choiceTarget, pickOption } from './intake-pick';
import { IntakeSwitchRow } from './intake-switch-row';
import type { IntakeModel } from './use-intake-screen';

const GOALS = GOAL_PRESET_OPTIONS.map((o) => ({ id: o.value, label: o.label }));

/**
 * Step 3, Goal and safety (design 4): the Goal part (shared 9.42 with the intake's differences, 5.8) holding the
 * goal choice, Target weight and the "Hold at" chip; the safety banners (5.10); then Medical, its conditions and
 * switches.
 */
export const IntakeStepGoal = ({ m }: { m: IntakeModel }) => {
  const v = m.values;
  const goalLine = useId();
  const weightKg = intakeWeightKg(v, m.prefs);
  const hold =
    v.goal === 'MAINTAIN' && weightKg !== null && v.targetWeight.trim() === '' ? weightKg : null;
  const choose = (goal: GoalPreset) =>
    m.choose({ goal, rate: 'STANDARD', targetKcal: null }, ['goal']);
  return (
    <>
      <GdGoal
        required
        calm
        hideEmptyValue
        holdsAtMaintain
        desktop={false}
        pace={m.calc?.pace ?? null}
        preset={v.goal}
        // The rail's filled part only with a pace, as Tools: with no goal the slider waits unfilled (shared 9.42).
        tdeeKcal={m.calc?.pace == null ? null : m.calc.preview.tdeeKcal}
        weightUnit={m.prefs.weight}
        emptyHint={
          m.calc === null
            ? 'Enter height, weight and activity to set a calorie target.'
            : 'Choose a goal to set its pace.'
        }
        onPreset={choose}
        onRate={(rate) => m.choose({ rate, targetKcal: null })}
        onTarget={(targetKcal, rate) => m.edit({ targetKcal, rate })}
        choice={
          <span className={m.errors.goal === undefined ? 'f' : 'f bad'}>
            <span
              ref={choiceTarget(m.target('goal'))}
              className={m.errors.goal === undefined ? 'chw' : 'chw bad'}
            >
              <GdSegmented
                variant="section"
                label="Goal"
                equal
                buttonPadX={6}
                labelSize={13}
                items={GOALS}
                value={v.goal}
                onChange={(id) => {
                  const goal = pickOption(GOALS, id);
                  if (goal !== undefined) choose(goal);
                }}
              />
            </span>
            <IntakeFieldError id={goalLine} error={m.errors.goal} />
          </span>
        }
        field={
          <span className="tw">
            <IntakeField
              m={m}
              id="intake-target"
              error="targetWeight"
              label="Target weight"
              required
              unit={m.prefs.weight}
              value={v.targetWeight}
              onChange={(targetWeight) => m.edit({ targetWeight }, ['targetWeight'])}
              input={{ inputMode: 'decimal', returnKeyType: 'done' }}
            />
            {hold === null ? null : (
              <button
                type="button"
                className="chip use"
                data-press=""
                onClick={() => m.choose({ targetWeight: v.weight }, ['targetWeight'])}
              >
                Hold at {formatBodyWeight(hold, m.prefs.weight)}
              </button>
            )}
          </span>
        }
      />
      <IntakeBanners items={m.safety} />
      <GdWellSection glyph={<IntakeIcon name="heart" size={14} stroke={2.2} />} title="Medical">
        <span className="f">
          <label className="ta">
            <span className="lb">Medical conditions</span>
            <textarea
              rows={2}
              maxLength={500}
              placeholder="e.g. hypertension, asthma"
              value={v.conditions}
              onChange={(e) => m.edit({ conditions: e.target.value })}
            />
          </label>
          <span className="hlp">One per line, or separated by commas.</span>
        </span>
        <span className="sws">
          <IntakeSwitchRow
            label="Physician clearance required"
            on={v.clearance}
            onToggle={() => m.choose({ clearance: !v.clearance })}
          />
          {v.sex === 'F' ? (
            <IntakeSwitchRow
              label="Currently pregnant"
              on={v.pregnant}
              onToggle={() => m.choose({ pregnant: !v.pregnant })}
            />
          ) : null}
        </span>
      </GdWellSection>
    </>
  );
};
