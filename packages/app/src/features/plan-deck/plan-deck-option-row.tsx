'use client';

import { Fragment, useId } from 'react';
import { GdIcon } from '@gymos/ui';
import type { PlanDeckOption } from './plan-deck-view';

const TONE = { in: '', off: ' ov', allergy: ' bad' } as const;

/**
 * An option (design 5.5, direction A, O401): a card whose first line holds the letter disc, the energy and its mark
 * (`check` "in range", `alert` "+7%" in `over`, `alert` "allergy" in `flag`), then its foods one per line with the
 * amount in its own column, a draft's changes on the food (shared 9.55), and the allergen line. Opens the sheet.
 */
export const PlanDeckOptionRow = ({
  o,
  onOpen,
}: {
  o: PlanDeckOption;
  onOpen: (key: string) => void;
}) => {
  const changesId = `${useId()}-ch`;
  return (
    <li>
      <button
        type="button"
        className={`op${o.mark === null ? '' : TONE[o.mark.tone]}`}
        aria-label={o.label}
        aria-describedby={o.changes === null ? undefined : changesId}
        aria-haspopup="dialog"
        onClick={() => onOpen(o.key)}
      >
        <span className="oh">
          <span className="l" aria-hidden>
            {o.letter}
          </span>
          <span className="kc">
            {o.kcal} <span>kcal</span>
          </span>
          {o.mark === null ? null : (
            <small className="mk">
              <GdIcon
                name={o.mark.tone === 'in' ? 'check' : 'alert'}
                use="mark"
                color="currentColor"
              />
              {o.mark.text}
            </small>
          )}
        </span>
        <span className="fg">
          {o.foods.map((f) => (
            <Fragment key={f.key}>
              <span className={f.change === null ? 'fa' : 'fa ch'}>{f.amount}</span>
              <span className="fn">
                {f.name}
                {f.change === null ? null : f.change.kind === 'new' ? (
                  <small className="dl">new</small>
                ) : (
                  <small>was {f.change.was}</small>
                )}
              </span>
            </Fragment>
          ))}
          {o.removed.map((f) => (
            <Fragment key={`x-${f.key}`}>
              <s className="fa">{f.amount}</s>
              <s className="fn">{f.name}</s>
            </Fragment>
          ))}
        </span>
        {o.sub === null ? null : <small className="al">{o.sub}</small>}
      </button>
      {o.changes === null ? null : (
        <span id={changesId} className="sr">
          {o.changes}
        </span>
      )}
    </li>
  );
};
