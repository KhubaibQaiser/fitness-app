'use client';

import { Fragment, useId } from 'react';
import { GdIcon } from '@gymos/ui';
import type { PlanDeckOption } from '../../../plan-deck-view';

const TONE = { in: '', off: ' ov', allergy: ' bad' } as const;

/**
 * The meal's chosen option (design 5.5, v5 17.6): its first line holds the figure against its target, "612 of about
 * 640 kcal" (O417), and its mark (`check` "in range", `alert` "+7%" in `over`, `alert` "allergy" in `flag`), then its
 * foods one per line with the amount in its own column, a draft's changes on the food (shared 9.55), and the
 * allergen line. Switched in, it slides 12 px from the side its letter lies on (17.11). Opens the sheet.
 */
export const PlanDeckOptionRow = ({
  o,
  slide,
  bump = 0,
  isOut = false,
  onOpen,
}: {
  o: PlanDeckOption;
  slide: 'r' | 'l' | null;
  bump?: number;
  isOut?: boolean;
  onOpen: (key: string) => void;
}) => {
  const changesId = `${useId()}-ch`;
  return (
    <>
      <button
        type="button"
        className={`op${o.mark === null ? '' : TONE[o.mark.tone]}${slide === null ? '' : ` in-${slide}`}${bump === 0 ? '' : ` bump-${bump % 2}`}`}
        aria-label={o.label}
        aria-describedby={o.changes === null ? undefined : changesId}
        aria-haspopup="dialog"
        onClick={() => onOpen(o.key)}
      >
        <span className="oh" aria-busy={isOut || undefined}>
          <span className="kc">
            {o.kcal} <small>{o.target === null ? 'kcal' : `of about ${o.target} kcal`}</small>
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
    </>
  );
};
