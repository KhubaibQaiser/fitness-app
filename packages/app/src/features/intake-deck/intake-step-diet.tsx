'use client';

import { useId, useRef, useState } from 'react';
import type { Food, Restriction } from '@gymos/contracts';
import { formatRestrictionLabel } from '@gymos/core/nutrition';
import { GdWellSection } from '../../glass-deck/gd-well-section';
import { DIETARY_ALLERGENS, DIETARY_RELIGIOUS } from '../dietary/dietary-catalog';
import { IntakeChip } from './intake-chip';
import { IntakeFoodSheet } from './intake-food-sheet';
import { IntakeIcon } from './intake-icon';
import type { IntakeModel } from './use-intake-screen';

const ALLERGY = DIETARY_ALLERGENS.map((a) => ({
  code: `allergen:${a}`,
  type: 'ALLERGY_SEVERE' as const,
}));
const LIFESTYLE = DIETARY_RELIGIOUS.map((r) => ({
  code: `religious:${r}`,
  type: 'RELIGIOUS' as const,
}));

/**
 * Step 4, Diet (design 4): severe allergies and lifestyle as chips with the dietary codes; preferred foods as
 * pressed chips with "Add a food", which opens the food search sheet (5.22). Each food is `preferred:<id>` with its
 * name in `note` (ADR-0015 D6, as the shipped step).
 */
export const IntakeStepDiet = ({ m }: { m: IntakeModel }) => {
  const list = m.values.dietary;
  const has = (code: string) => list.some((r) => r.code === code);
  const [sheet, setSheet] = useState(false);
  const addRef = useRef<HTMLButtonElement | null>(null);
  const alId = useId();
  const liId = useId();
  const prId = useId();
  const toggle = (r: Restriction) =>
    m.edit({ dietary: has(r.code) ? list.filter((x) => x.code !== r.code) : [...list, r] });
  const preferred = list.filter((r) => r.type === 'PREFERRED');
  const onFood = (food: Food) =>
    toggle({ type: 'PREFERRED', code: `preferred:${food.id}`, note: food.name });
  return (
    <>
      <GdWellSection icon="alert" title="Severe allergies">
        <span className="chips" role="group" aria-labelledby={alId}>
          <span id={alId} className="sr">
            Severe allergies
          </span>
          {ALLERGY.map((r) => (
            <IntakeChip
              key={r.code}
              label={formatRestrictionLabel(r.code)}
              on={has(r.code)}
              onToggle={() => toggle(r)}
            />
          ))}
        </span>
        <span className="hlp c4">A severe allergy keeps those foods out of every plan.</span>
      </GdWellSection>
      <GdWellSection icon="food" title="Religious and lifestyle">
        <span className="chips" role="group" aria-labelledby={liId}>
          <span id={liId} className="sr">
            Religious and lifestyle
          </span>
          {LIFESTYLE.map((r) => (
            <IntakeChip
              key={r.code}
              label={formatRestrictionLabel(r.code)}
              on={has(r.code)}
              onToggle={() => toggle(r)}
            />
          ))}
        </span>
      </GdWellSection>
      <GdWellSection
        glyph={<IntakeIcon name="heart" size={14} stroke={2.2} />}
        title="Preferred foods"
      >
        <span className="chips" role="group" aria-labelledby={prId}>
          <span id={prId} className="sr">
            Preferred foods
          </span>
          {preferred.map((r) => (
            <IntakeChip
              key={r.code}
              label={r.note ?? formatRestrictionLabel(r.code)}
              on
              onToggle={() => toggle(r)}
            />
          ))}
          <button
            ref={addRef}
            type="button"
            className="chip add"
            data-press=""
            aria-haspopup="dialog"
            onClick={() => setSheet(true)}
          >
            <IntakeIcon name="plus" size={16} stroke={2.2} />
            Add a food
          </button>
        </span>
        <span className="hlp c4">The planner picks these more often.</span>
      </GdWellSection>
      <IntakeFoodSheet
        open={sheet}
        chosen={new Set(preferred.map((r) => r.code.replace(/^preferred:/, '')))}
        onToggle={onFood}
        onClose={() => {
          setSheet(false);
          addRef.current?.focus();
        }}
      />
    </>
  );
};
