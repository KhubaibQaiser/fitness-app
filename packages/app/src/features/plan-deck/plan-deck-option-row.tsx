'use client';

import { GdIcon } from '@gymos/ui';
import type { PlanDeckOption } from './plan-deck-view';

const TONE = { in: '', off: ' ov', allergy: ' bad' } as const;

/**
 * An option row (design 5.5): the letter disc, the foods with the allergen line under them, the energy and its mark
 * (`check` "in range", `alert` "+7%" in `over`, `alert` "allergy" in `flag`). Opens the option sheet.
 */
export const PlanDeckOptionRow = ({
  o,
  onOpen,
}: {
  o: PlanDeckOption;
  onOpen: (key: string) => void;
}) => (
  <li>
    <button
      type="button"
      className={`op${o.mark === null ? '' : TONE[o.mark.tone]}`}
      aria-label={o.label}
      aria-haspopup="dialog"
      onClick={() => onOpen(o.key)}
    >
      <span className="l" aria-hidden>
        {o.letter}
      </span>
      <span className="f">
        <span>{o.foods}</span>
        {o.sub === null ? null : <small>{o.sub}</small>}
      </span>
      <span className="k">
        {o.kcal}
        {o.mark === null ? null : (
          <small>
            <GdIcon
              name={o.mark.tone === 'in' ? 'check' : 'alert'}
              use="mark"
              color="currentColor"
            />
            {o.mark.text}
          </small>
        )}
      </span>
    </button>
  </li>
);
