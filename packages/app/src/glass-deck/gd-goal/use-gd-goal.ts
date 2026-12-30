'use client';

import { useLayoutEffect, useRef } from 'react';
import type { GoalPreset } from '@gymos/core/nutrition';
import type { WeightUnit } from '@gymos/core/units';
import { GD_MS, gdSpringEasing, useReducedMotion } from '@gymos/ui';
import { paceValueText } from '../../features/goal-form/pace-value-text';
import { type PaceControlView } from '../../lib/pace-control';
import { gdGoalEnds, gdGoalHelper, gdGoalPace } from './gd-goal-copy';

const LAYOUT_MS = 492;

/**
 * What the Goal part draws (shared 9.42) from the shipped `buildPaceControlView`: the pressed pace, the value
 * line, the slider's ends, the helper or warning, and the warning line's arrival (its height from 0 with its
 * opacity on the layout spring, the icon's one pop).
 */
export const useGdGoal = ({
  pace,
  preset,
  weightUnit,
  emptyHint,
  calm,
  holdsAtMaintain,
}: {
  pace: PaceControlView | null;
  preset: GoalPreset | null;
  weightUnit: WeightUnit;
  emptyHint: string;
  calm: boolean;
  holdsAtMaintain: boolean;
}) => {
  const reduced = useReducedMotion();
  const named = pace === null ? null : gdGoalPace(pace, preset, holdsAtMaintain);
  const helper = gdGoalHelper(pace, preset ?? 'MAINTAIN', emptyHint, calm);
  const line = useRef<HTMLElement>(null);
  const icon = useRef<HTMLSpanElement>(null);
  const was = useRef(helper.tone);
  useLayoutEffect(
    function animateNewGoalWarning() {
      const before = was.current;
      was.current = helper.tone;
      const el = line.current;
      if (el === null || helper.tone === null || before !== null || reduced) return;
      const h = el.getBoundingClientRect().height;
      el.animate(
        [
          { height: '0px', opacity: 0, overflow: 'hidden' },
          { height: `${h}px`, opacity: 1, overflow: 'hidden' },
        ],
        { duration: LAYOUT_MS, easing: gdSpringEasing('layout') },
      );
      icon.current?.animate(
        [
          { transform: 'scale(1)' },
          { transform: 'scale(1.16)', offset: 0.35 },
          { transform: 'scale(1)' },
        ],
        {
          duration: GD_MS.release,
          easing: gdSpringEasing('control'),
        },
      );
    },
    [helper.tone, reduced],
  );
  return {
    helper,
    line,
    icon,
    waiting: pace === null,
    // A custom target presses no pace (its thumb fades); Maintain's pace choice waits.
    pressed: named?.pressed ?? null,
    paceWaits: pace === null || preset === 'MAINTAIN',
    valueLine:
      pace === null || named === null
        ? null
        : paceValueText({ ...pace, label: named.label }, weightUnit),
    ends: pace === null || preset === null ? null : gdGoalEnds(preset, pace.min, pace.max),
  };
};
