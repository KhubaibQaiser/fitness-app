'use client';

import { GdIcon } from '@gymos/ui';
import { GdWellSection } from '../../glass-deck/gd-well-section';

/** Meal planner (Account 5.15): one link row to the meal naming editor, its own screen. */
export const AccountMealWell = ({ onOpen }: { onOpen: () => void }) => (
  <GdWellSection icon="food" title="Meal planner">
    <button type="button" className="lr" onClick={onOpen}>
      <span className="tx">
        <b>Meal naming instructions</b>
        <small>How meals are named and described in your plans.</small>
      </span>
      <GdIcon name="rightArrow" color="currentColor" />
    </button>
  </GdWellSection>
);
