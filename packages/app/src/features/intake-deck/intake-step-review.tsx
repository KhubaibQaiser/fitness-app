'use client';

import type { GdIconName } from '@gymos/ui';
import { GdWellSection } from '../../glass-deck/gd-well-section';
import { buildReview } from './intake-review';
import type { IntakeStep } from './intake-values';
import type { IntakeModel } from './use-intake-screen';

const ICONS: Record<IntakeStep, GdIconName> = {
  1: 'user',
  2: 'scale',
  3: 'target',
  4: 'food',
  5: 'edit',
};

/**
 * Step 5, Review and sign (design 4, 5.12): the four summary wells, each with Edit. The path chart, the safety
 * banners and the signature arrive in their own pull requests.
 */
export const IntakeStepReview = ({ m }: { m: IntakeModel }) => (
  <>
    {m.today === null
      ? null
      : buildReview(m.values, m.calc, m.prefs, m.today).map((w) => (
          <GdWellSection
            key={w.step}
            icon={ICONS[w.step]}
            title={w.title}
            action={
              <button
                type="button"
                className="tb"
                data-press=""
                aria-label={`Edit ${w.title.toLowerCase()}`}
                onClick={() => m.editStep(w.step)}
              >
                Edit
              </button>
            }
          >
            <ul className="kv">
              {w.rows.map((r) => (
                <li key={r.name}>
                  <span>{r.name}</span>
                  <b>{r.value}</b>
                </li>
              ))}
            </ul>
          </GdWellSection>
        ))}
  </>
);
